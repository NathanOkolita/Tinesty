import { simulateFrustrationCampaign } from "./frustration.ts";
import { simulateRunDownMixedGame } from "./runDown.ts";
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

function finalize(metrics: Record<AiDifficulty, MutableMetrics>, includePlace: boolean): Record<AiDifficulty, DifficultyMetrics> {
  return Object.fromEntries(AI_DIFFICULTIES.map((difficulty) => {
    const value = metrics[difficulty];
    return [difficulty, {
      samples: value.samples,
      wins: value.wins,
      averagePlace: includePlace && value.samples ? value.place / value.samples : null,
      averageCompletedStages: !includePlace && value.samples ? value.completedStages / value.samples : null,
      averageScore: !includePlace && value.samples ? value.score / value.samples : null,
    }];
  })) as Record<AiDifficulty, DifficultyMetrics>;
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
    runDown: finalize(runDown, true),
    frustration: finalize(frustration, false),
  };
}
