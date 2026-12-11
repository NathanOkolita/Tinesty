import { simulateRunDownGame, type RunDownDifficulty } from "../src/lib/runDown.ts";

const requestedSeeds = Number.parseInt(process.argv[2] ?? "100", 10);
if (!Number.isInteger(requestedSeeds) || requestedSeeds < 1 || requestedSeeds > 10_000) {
  throw new Error("Seed count must be an integer from 1 through 10000");
}

const difficulties: readonly RunDownDifficulty[] = ["beginner", "intermediate", "expert"];
let failures = 0;
let maximumActions = 0;
let totalActions = 0;
const started = Date.now();

for (let seed = 1; seed <= requestedSeeds; seed += 1) {
  for (const playerCount of [2, 3, 4]) {
    for (const difficulty of difficulties) {
      const result = simulateRunDownGame({ seed, playerCount, difficulty });
      if (!result.finished) failures += 1;
      maximumActions = Math.max(maximumActions, result.actions);
      totalActions += result.actions;
    }
  }
}

const simulations = requestedSeeds * 3 * difficulties.length;
console.log(JSON.stringify({
  simulations,
  failures,
  maximumActions,
  averageActions: Math.round(totalActions / simulations),
  elapsedMs: Date.now() - started,
}, null, 2));

if (failures > 0) process.exitCode = 1;
