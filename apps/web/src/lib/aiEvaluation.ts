import { simulateFrustrationCampaign } from "./frustration.ts";
import { simulateRunDownMixedGame } from "./runDown.ts";
import { simulateHighRollerGame } from "./highRoller.ts";
import { simulateInvestmentDynastyGame } from "./investmentDynasty.ts";
import type { AiDifficulty } from "./aiRoster.ts";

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
  };
}
