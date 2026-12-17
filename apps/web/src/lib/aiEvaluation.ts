import { simulateFrustrationCampaign } from "./frustration.ts";
import { simulateRunDownMixedGame } from "./runDown.ts";
import { simulateHighRollerGame } from "./highRoller.ts";
import { simulateInvestmentDynastyGame } from "./investmentDynasty.ts";
import { getTransportCandidateMap } from "../games/transport/maps.ts";
import { calculateTransportStandings } from "../games/transport/scoring.ts";
import { simulateTransportComputerGame } from "../games/transport/simulation.ts";
import { AI_OPPONENTS, type AiDifficulty, type AiOpponentId } from "./aiRoster.ts";

export const AI_DIFFICULTIES = ["beginner", "intermediate", "expert"] as const satisfies readonly AiDifficulty[];

export type DifficultyMetrics = Readonly<{
  samples: number;
  wins: number;
  averagePlace: number | null;
  averageCompletedStages: number | null;
  averageScore: number | null;
}>;

export type AiEvaluation = Readonly<{
  metadata: Readonly<{
    seeds: number;
    gamesPerEngine: number;
    frustrationActionLimit: number;
    frustrationFinishedGames: number;
    frustrationBoundedGames: number;
  }>;
  runDown: Readonly<Record<AiDifficulty, DifficultyMetrics>>;
  frustration: Readonly<Record<AiDifficulty, DifficultyMetrics>>;
  busted: Readonly<Record<AiDifficulty, DifficultyMetrics>>;
  investmentTinesty: Readonly<Record<AiDifficulty, DifficultyMetrics>>;
  transportTinesty: Readonly<Record<AiDifficulty, DifficultyMetrics>>;
}>;

export type AiPersonalityEvaluation = Readonly<{
  metadata: Readonly<{
    seeds: number;
    gamesPerEngine: number;
    samplesPerOpponent: number;
    frustrationActionLimit: number;
  }>;
  runDown: Readonly<Record<AiOpponentId, DifficultyMetrics>>;
  frustration: Readonly<Record<AiOpponentId, DifficultyMetrics>>;
  busted: Readonly<Record<AiOpponentId, DifficultyMetrics>>;
  investmentTinesty: Readonly<Record<AiOpponentId, DifficultyMetrics>>;
  transportTinesty: Readonly<Record<AiOpponentId, DifficultyMetrics>>;
}>;

export type BustedPersonalityEvaluation = Readonly<{
  metadata: Readonly<{ seeds: number; games: number; samplesPerOpponent: number }>;
  opponents: Readonly<Record<AiOpponentId, DifficultyMetrics>>;
}>;

function rotatedDifficulties(offset: number): AiDifficulty[] {
  return AI_DIFFICULTIES.map((_, index) => AI_DIFFICULTIES[(index + offset) % AI_DIFFICULTIES.length]!);
}

type MutableMetrics = { samples: number; wins: number; place: number; completedStages: number; score: number };
function blankMetrics(): Record<AiDifficulty, MutableMetrics> {
  return {
    beginner: { samples: 0, wins: 0, place: 0, completedStages: 0, score: 0 },
    intermediate: { samples: 0, wins: 0, place: 0, completedStages: 0, score: 0 },
    expert: { samples: 0, wins: 0, place: 0, completedStages: 0, score: 0 },
  };
}

function blankOpponentMetrics(): Record<AiOpponentId, MutableMetrics> {
  return Object.fromEntries(AI_OPPONENTS.map(({ id }) => [id, {
    samples: 0, wins: 0, place: 0, completedStages: 0, score: 0,
  }])) as Record<AiOpponentId, MutableMetrics>;
}

function finalize(metrics: Record<AiDifficulty, MutableMetrics>, options: {
  includePlace?: boolean;
  includeCompletedStages?: boolean;
  includeScore?: boolean;
}): Record<AiDifficulty, DifficultyMetrics> {
  return Object.fromEntries(AI_DIFFICULTIES.map((difficulty) => {
    const value = metrics[difficulty];
    return [difficulty, {
      samples: value.samples,
      wins: value.wins,
      averagePlace: options.includePlace && value.samples ? value.place / value.samples : null,
      averageCompletedStages: options.includeCompletedStages && value.samples ? value.completedStages / value.samples : null,
      averageScore: options.includeScore && value.samples ? value.score / value.samples : null,
    }];
  })) as Record<AiDifficulty, DifficultyMetrics>;
}

function finalizeOpponents(metrics: Record<AiOpponentId, MutableMetrics>, options: {
  includePlace?: boolean;
  includeCompletedStages?: boolean;
  includeScore?: boolean;
}): Record<AiOpponentId, DifficultyMetrics> {
  return Object.fromEntries(AI_OPPONENTS.map(({ id }) => {
    const value = metrics[id];
    return [id, {
      samples: value.samples,
      wins: value.wins,
      averagePlace: options.includePlace && value.samples ? value.place / value.samples : null,
      averageCompletedStages: options.includeCompletedStages && value.samples ? value.completedStages / value.samples : null,
      averageScore: options.includeScore && value.samples ? value.score / value.samples : null,
    }];
  })) as Record<AiOpponentId, DifficultyMetrics>;
}

function placesByValue(entries: readonly { id: string; value: number }[]): Map<string, number> {
  const sorted = [...entries].sort((left, right) => right.value - left.value || left.id.localeCompare(right.id));
  const places = new Map<string, number>();
  let priorValue: number | null = null;
  let priorPlace = 0;
  sorted.forEach((entry, index) => {
    const place = priorValue === entry.value ? priorPlace : index + 1;
    places.set(entry.id, place);
    priorValue = entry.value;
    priorPlace = place;
  });
  return places;
}

/** Rotates difficulty across seats for every seed to reduce starter/deal bias. */
export function evaluateAiDifficulties(options: { seeds: number; frustrationActionLimit: number }): AiEvaluation {
  if (!Number.isInteger(options.seeds) || options.seeds < 1 || options.seeds > 1_000) {
    throw new Error("AI evaluation seed count must be from 1 through 1000");
  }
  if (!Number.isInteger(options.frustrationActionLimit)
    || options.frustrationActionLimit < 1
    || options.frustrationActionLimit > 100_000) {
    throw new Error("Frustration AI evaluation action limit must be from 1 through 100000");
  }
  const runDown = blankMetrics();
  const frustration = blankMetrics();
  const busted = blankMetrics();
  const investmentTinesty = blankMetrics();
  const transportTinesty = blankMetrics();
  const transportMap = getTransportCandidateMap("river-valley-sparse")!;
  let frustrationFinishedGames = 0;
  for (let seed = 1; seed <= options.seeds; seed += 1) {
    for (let rotation = 0; rotation < AI_DIFFICULTIES.length; rotation += 1) {
      const difficulties = rotatedDifficulties(rotation);
      const runDownResult = simulateRunDownMixedGame({ seed, difficulties });
      if (!runDownResult.finished) throw new Error(`Run Down AI evaluation did not finish seed ${seed}, rotation ${rotation}`);
      for (const result of runDownResult.results) {
        const metric = runDown[result.difficulty];
        metric.samples += 1;
        metric.place += result.place;
        if (result.place === 1) metric.wins += 1;
      }

      const frustrationResult = simulateFrustrationCampaign({
        seed,
        playerCount: 3,
        difficulties,
        actionLimit: options.frustrationActionLimit,
      });
      if (frustrationResult.stopped === "finished") frustrationFinishedGames += 1;
      for (const player of frustrationResult.state.players) {
        const metric = frustration[player.aiDifficulty!];
        metric.samples += 1;
        metric.completedStages += frustrationResult.stageCompletions[player.id] ?? 0;
        metric.score += player.score;
        if (frustrationResult.state.winnerId === player.id) metric.wins += 1;
      }

      const bustedResult = simulateHighRollerGame({
        seed,
        length: "normal",
        playerCount: 3,
        difficulties,
      });
      const bustedPlaces = placesByValue(bustedResult.state.players.map((player) => ({ id: player.id, value: player.score })));
      for (const player of bustedResult.state.players) {
        const metric = busted[player.aiDifficulty!];
        metric.samples += 1;
        metric.place += bustedPlaces.get(player.id)!;
        metric.score += player.score;
        if (bustedResult.state.winnerId === player.id) metric.wins += 1;
      }

      const investmentResult = simulateInvestmentDynastyGame({
        seed,
        playerCount: 3,
        difficulties,
      });
      const investmentPlaces = placesByValue(investmentResult.state.gameResult!.players.map((player) => ({
        id: player.playerId,
        value: player.finalBank,
      })));
      for (const player of investmentResult.state.players) {
        const settlement = investmentResult.state.gameResult!.players.find(({ playerId }) => playerId === player.id)!;
        const metric = investmentTinesty[player.aiDifficulty!];
        metric.samples += 1;
        metric.place += investmentPlaces.get(player.id)!;
        metric.score += settlement.finalBank;
        if (investmentResult.state.gameResult!.winnerIds.includes(player.id)) metric.wins += 1;
      }

      const transportResult = simulateTransportComputerGame({
        map: transportMap,
        seed,
        playerCount: 3,
        difficulties,
        preset: "merchant",
        victory: "network",
      });
      const transportStandings = calculateTransportStandings(transportResult.state);
      const transportPlaces = placesByValue(transportStandings.scores.map((score) => ({
        id: score.playerId,
        value: score.networkTowns,
      })));
      for (const player of transportResult.state.players) {
        const score = transportStandings.scores.find(({ playerId }) => playerId === player.id)!;
        const metric = transportTinesty[player.aiDifficulty!];
        metric.samples += 1;
        metric.place += transportPlaces.get(player.id)!;
        metric.score += score.networkTowns;
        if (transportStandings.winnerIds.includes(player.id)) metric.wins += 1;
      }
    }
  }
  const gamesPerEngine = options.seeds * AI_DIFFICULTIES.length;
  return {
    metadata: {
      seeds: options.seeds,
      gamesPerEngine,
      frustrationActionLimit: options.frustrationActionLimit,
      frustrationFinishedGames,
      frustrationBoundedGames: gamesPerEngine - frustrationFinishedGames,
    },
    runDown: finalize(runDown, { includePlace: true }),
    frustration: finalize(frustration, { includeCompletedStages: true, includeScore: true }),
    busted: finalize(busted, { includePlace: true, includeScore: true }),
    investmentTinesty: finalize(investmentTinesty, { includePlace: true, includeScore: true }),
    transportTinesty: finalize(transportTinesty, { includePlace: true, includeScore: true }),
  };
}

/**
 * Rotates each approved opponent through every seat in four fixed cohorts.
 * All seats use Intermediate so this measures personality separately from
 * difficulty and avoids starter/deal bias within each cohort.
 */
export function evaluateAiPersonalities(options: {
  seeds: number;
  frustrationActionLimit: number;
}): AiPersonalityEvaluation {
  if (!Number.isInteger(options.seeds) || options.seeds < 1 || options.seeds > 100) {
    throw new Error("AI personality evaluation seed count must be from 1 through 100");
  }
  if (!Number.isInteger(options.frustrationActionLimit)
    || options.frustrationActionLimit < 1 || options.frustrationActionLimit > 100_000) {
    throw new Error("Frustration AI evaluation action limit must be from 1 through 100000");
  }
  const runDown = blankOpponentMetrics();
  const frustration = blankOpponentMetrics();
  const busted = blankOpponentMetrics();
  const investmentTinesty = blankOpponentMetrics();
  const transportTinesty = blankOpponentMetrics();
  const difficulties = ["intermediate", "intermediate", "intermediate"] as const;
  const transportMap = getTransportCandidateMap("river-valley-sparse")!;
  const cohorts = Array.from({ length: 4 }, (_, index) => AI_OPPONENTS
    .slice(index * 3, index * 3 + 3).map(({ id }) => id));

  for (let seed = 1; seed <= options.seeds; seed += 1) {
    for (const cohort of cohorts) {
      for (let rotation = 0; rotation < 3; rotation += 1) {
        const opponentIds = cohort.map((_, index) => cohort[(index + rotation) % 3]!) as AiOpponentId[];
        const runDownResult = simulateRunDownMixedGame({ seed, difficulties, opponentIds });
        if (!runDownResult.finished) throw new Error(`Run Down personality evaluation did not finish seed ${seed}`);
        for (const result of runDownResult.results) {
          const metric = runDown[result.opponentId];
          metric.samples += 1;
          metric.place += result.place;
          if (result.place === 1) metric.wins += 1;
        }

        const frustrationResult = simulateFrustrationCampaign({
          seed, playerCount: 3, difficulties, opponentIds,
          actionLimit: options.frustrationActionLimit,
        });
        for (const player of frustrationResult.state.players) {
          const metric = frustration[player.aiOpponentId!];
          metric.samples += 1;
          metric.completedStages += frustrationResult.stageCompletions[player.id] ?? 0;
          metric.score += player.score;
          if (frustrationResult.state.winnerId === player.id) metric.wins += 1;
        }

        const bustedResult = simulateHighRollerGame({
          seed, length: "normal", playerCount: 3, difficulties, opponentIds,
        });
        const bustedPlaces = placesByValue(bustedResult.state.players.map((player) => ({ id: player.id, value: player.score })));
        for (const player of bustedResult.state.players) {
          const metric = busted[player.aiOpponentId!];
          metric.samples += 1;
          metric.place += bustedPlaces.get(player.id)!;
          metric.score += player.score;
          if (bustedResult.state.winnerId === player.id) metric.wins += 1;
        }

        const investmentResult = simulateInvestmentDynastyGame({
          seed, playerCount: 3, difficulties, opponentIds,
        });
        const investmentPlaces = placesByValue(investmentResult.state.gameResult!.players.map((player) => ({
          id: player.playerId, value: player.finalBank,
        })));
        for (const player of investmentResult.state.players) {
          const settlement = investmentResult.state.gameResult!.players.find(({ playerId }) => playerId === player.id)!;
          const metric = investmentTinesty[player.aiOpponentId!];
          metric.samples += 1;
          metric.place += investmentPlaces.get(player.id)!;
          metric.score += settlement.finalBank;
          if (investmentResult.state.gameResult!.winnerIds.includes(player.id)) metric.wins += 1;
        }

        const transportResult = simulateTransportComputerGame({
          map: transportMap, seed, playerCount: 3, difficulties, opponentIds,
          preset: "merchant", victory: "network",
        });
        const standings = calculateTransportStandings(transportResult.state);
        const transportPlaces = placesByValue(standings.scores.map((score) => ({
          id: score.playerId, value: score.networkTowns,
        })));
        for (const player of transportResult.state.players) {
          const score = standings.scores.find(({ playerId }) => playerId === player.id)!;
          const metric = transportTinesty[player.aiOpponentId!];
          metric.samples += 1;
          metric.place += transportPlaces.get(player.id)!;
          metric.score += score.networkTowns;
          if (standings.winnerIds.includes(player.id)) metric.wins += 1;
        }
      }
    }
  }
  const gamesPerEngine = options.seeds * cohorts.length * 3;
  return {
    metadata: {
      seeds: options.seeds,
      gamesPerEngine,
      samplesPerOpponent: options.seeds * 3,
      frustrationActionLimit: options.frustrationActionLimit,
    },
    runDown: finalizeOpponents(runDown, { includePlace: true }),
    frustration: finalizeOpponents(frustration, { includeCompletedStages: true, includeScore: true }),
    busted: finalizeOpponents(busted, { includePlace: true, includeScore: true }),
    investmentTinesty: finalizeOpponents(investmentTinesty, { includePlace: true, includeScore: true }),
    transportTinesty: finalizeOpponents(transportTinesty, { includePlace: true, includeScore: true }),
  };
}

/** A fast, isolated campaign for calibrating Busted without simulating four unrelated engines. */
export function evaluateBustedPersonalities(options: { seeds: number }): BustedPersonalityEvaluation {
  if (!Number.isInteger(options.seeds) || options.seeds < 1 || options.seeds > 1_000) {
    throw new Error("Busted personality evaluation seed count must be from 1 through 1000");
  }
  const metrics = blankOpponentMetrics();
  const difficulties = ["intermediate", "intermediate", "intermediate"] as const;
  const cohorts = Array.from({ length: 4 }, (_, index) => AI_OPPONENTS
    .slice(index * 3, index * 3 + 3).map(({ id }) => id));
  for (let seed = 1; seed <= options.seeds; seed += 1) {
    for (const cohort of cohorts) {
      for (let rotation = 0; rotation < 3; rotation += 1) {
        const opponentIds = cohort.map((_, index) => cohort[(index + rotation) % 3]!) as AiOpponentId[];
        const result = simulateHighRollerGame({ seed, length: "normal", playerCount: 3, difficulties, opponentIds });
        const places = placesByValue(result.state.players.map((player) => ({ id: player.id, value: player.score })));
        for (const player of result.state.players) {
          const metric = metrics[player.aiOpponentId!];
          metric.samples += 1;
          metric.place += places.get(player.id)!;
          metric.score += player.score;
          if (result.state.winnerId === player.id) metric.wins += 1;
        }
      }
    }
  }
  return {
    metadata: { seeds: options.seeds, games: options.seeds * 12, samplesPerOpponent: options.seeds * 3 },
    opponents: finalizeOpponents(metrics, { includePlace: true, includeScore: true }),
  };
}
