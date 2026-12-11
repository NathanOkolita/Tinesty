import { simulateInvestmentDynastyGame } from "../src/lib/investmentDynasty.ts";

const requestedSeeds = Number.parseInt(process.argv[2] ?? "100", 10);
if (!Number.isInteger(requestedSeeds) || requestedSeeds < 1 || requestedSeeds > 10_000) {
  throw new Error("Seed count must be an integer from 1 through 10000");
}

let totalDecisions = 0;
let maximumDecisions = 0;
let totalTurns = 0;
let maximumTurns = 0;
const started = Date.now();
for (let seed = 1; seed <= requestedSeeds; seed += 1) {
  for (const playerCount of [2, 3, 4] as const) {
    const result = simulateInvestmentDynastyGame({ seed, playerCount });
    totalDecisions += result.decisions;
    maximumDecisions = Math.max(maximumDecisions, result.decisions);
    totalTurns += result.turns;
    maximumTurns = Math.max(maximumTurns, result.turns);
  }
}

const simulations = requestedSeeds * 3;
console.log(JSON.stringify({
  simulations,
  failures: 0,
  averageDecisions: Math.round(totalDecisions / simulations),
  maximumDecisions,
  averageTurns: Math.round(totalTurns / simulations),
  maximumTurns,
  elapsedMs: Date.now() - started,
}, null, 2));
