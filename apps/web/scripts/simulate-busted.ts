import { simulateHighRollerGame, type HighRollerLength } from "../src/lib/highRoller.ts";

const requestedSeeds = Number.parseInt(process.argv[2] ?? "100", 10);
if (!Number.isInteger(requestedSeeds) || requestedSeeds < 1 || requestedSeeds > 10_000) {
  throw new Error("Seed count must be an integer from 1 through 10000");
}

const lengths: readonly HighRollerLength[] = ["fast", "normal", "extended"];
const playerCounts = [2, 4, 8] as const;
let totalDecisions = 0;
let maximumDecisions = 0;
let totalTurns = 0;
let maximumTurns = 0;
let totalBanks = 0;
let totalBusts = 0;
const started = Date.now();

for (let seed = 1; seed <= requestedSeeds; seed += 1) {
  for (const length of lengths) {
    for (const playerCount of playerCounts) {
      const result = simulateHighRollerGame({ seed, length, playerCount });
      totalDecisions += result.decisions;
      maximumDecisions = Math.max(maximumDecisions, result.decisions);
      totalTurns += result.turns;
      maximumTurns = Math.max(maximumTurns, result.turns);
      totalBanks += result.banks;
      totalBusts += result.busts;
    }
  }
}

const simulations = requestedSeeds * lengths.length * playerCounts.length;
console.log(JSON.stringify({
  simulations,
  failures: 0,
  averageDecisions: Math.round(totalDecisions / simulations),
  maximumDecisions,
  averageTurns: Math.round(totalTurns / simulations),
  maximumTurns,
  totalBanks,
  totalBusts,
  elapsedMs: Date.now() - started,
}, null, 2));
