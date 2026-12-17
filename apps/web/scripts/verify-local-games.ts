import { simulateFrustrationCampaign } from "../src/lib/frustration.ts";
import { simulateHighRollerGame, type HighRollerLength } from "../src/lib/highRoller.ts";
import { simulateInvestmentDynastyGame } from "../src/lib/investmentDynasty.ts";
import { simulateRunDownGame, type RunDownDifficulty } from "../src/lib/runDown.ts";
import { TRANSPORT_CANDIDATE_MAPS } from "../src/games/transport/maps.ts";
import { runTransportLocalPreviewProbe, simulateTransportComputerGame } from "../src/games/transport/simulation.ts";

const requestedSeeds = Number.parseInt(process.argv[2] ?? "3", 10);
const frustrationActionLimit = Number.parseInt(process.argv[3] ?? "100", 10);
if (!Number.isInteger(requestedSeeds) || requestedSeeds < 1 || requestedSeeds > 100) {
  throw new Error("Seed count must be an integer from 1 through 100");
}
if (!Number.isInteger(frustrationActionLimit) || frustrationActionLimit < 1 || frustrationActionLimit > 10_000) {
  throw new Error("Frustration action limit must be an integer from 1 through 10000");
}

const runDownDifficulties: readonly RunDownDifficulty[] = ["beginner", "intermediate", "expert"];
const bustedLengths: readonly HighRollerLength[] = ["fast", "normal", "extended"];
const started = Date.now();
let runDownGames = 0;
let bustedGames = 0;
let investmentGames = 0;
let frustrationGames = 0;
let frustrationFinished = 0;
let frustrationLimits = 0;
let transportPreviews = 0;
let transportCompleted = 0;
let transportActions = 0;

for (let seed = 1; seed <= requestedSeeds; seed += 1) {
  for (const playerCount of [2, 3, 4] as const) {
    for (const difficulty of runDownDifficulties) {
      const result = simulateRunDownGame({ seed, playerCount, difficulty });
      if (!result.finished) throw new Error(`Run Down did not finish for seed ${seed}`);
      runDownGames += 1;
    }
    simulateInvestmentDynastyGame({ seed, playerCount });
    investmentGames += 1;
    const frustration = simulateFrustrationCampaign({ seed, playerCount, actionLimit: frustrationActionLimit });
    frustrationGames += 1;
    if (frustration.stopped === "finished") frustrationFinished += 1;
    else frustrationLimits += 1;
  }
  for (const playerCount of [2, 4, 8] as const) {
    for (const length of bustedLengths) {
      simulateHighRollerGame({ seed, length, playerCount });
      bustedGames += 1;
    }
  }
  for (const map of TRANSPORT_CANDIDATE_MAPS) {
    runTransportLocalPreviewProbe(map, seed);
    transportPreviews += 1;
    if (map.density === "sparse") {
      const result = simulateTransportComputerGame({ map, seed });
      transportCompleted += 1;
      transportActions += result.actions;
    }
  }
}

console.log(JSON.stringify({
  seeds: requestedSeeds,
  runDown: { games: runDownGames, failures: 0 },
  busted: { games: bustedGames, failures: 0 },
  investmentTinesty: { games: investmentGames, failures: 0 },
  frustration: {
    games: frustrationGames,
    actionLimit: frustrationActionLimit,
    finished: frustrationFinished,
    boundedRuns: frustrationLimits,
  },
  transportTinesty: {
    boundedPreviews: transportPreviews,
    candidateMapsPerSeed: TRANSPORT_CANDIDATE_MAPS.length,
    completedGames: transportCompleted,
    averageComputerActions: Math.round(transportActions / transportCompleted),
  },
  elapsedMs: Date.now() - started,
}, null, 2));
