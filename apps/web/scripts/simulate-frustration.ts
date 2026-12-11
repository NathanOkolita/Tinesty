import { simulateFrustrationCampaign } from "../src/lib/frustration.ts";

const requestedSeeds = Number.parseInt(process.argv[2] ?? "20", 10);
if (!Number.isInteger(requestedSeeds) || requestedSeeds < 1 || requestedSeeds > 1_000) {
  throw new Error("Seed count must be an integer from 1 through 1000");
}
const actionLimit = Number.parseInt(process.argv[3] ?? "250", 10);
if (!Number.isInteger(actionLimit) || actionLimit < 1 || actionLimit > 100_000) {
  throw new Error("Action limit must be an integer from 1 through 100000");
}

let finished = 0;
let stalemates = 0;
let limits = 0;
let totalActions = 0;
let maximumActions = 0;
let totalRounds = 0;
let maximumRounds = 0;
const started = Date.now();
for (let seed = 1; seed <= requestedSeeds; seed += 1) {
  for (const playerCount of [2, 3, 4] as const) {
    const result = simulateFrustrationCampaign({ seed, playerCount, actionLimit });
    if (result.stopped === "finished") finished += 1;
    else if (result.stopped === "stalemate") stalemates += 1;
    else limits += 1;
    totalActions += result.actions;
    maximumActions = Math.max(maximumActions, result.actions);
    totalRounds += result.rounds;
    maximumRounds = Math.max(maximumRounds, result.rounds);
  }
}

const simulations = requestedSeeds * 3;
console.log(JSON.stringify({
  simulations,
  actionLimit,
  finished,
  explicitStalemates: stalemates,
  limits,
  averageActions: Math.round(totalActions / simulations),
  maximumActions,
  averageRounds: Number((totalRounds / simulations).toFixed(1)),
  maximumRounds,
  elapsedMs: Date.now() - started,
}, null, 2));
