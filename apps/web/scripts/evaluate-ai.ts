import { evaluateAiDifficulties } from "../src/lib/aiEvaluation.ts";

const seeds = Number.parseInt(process.argv[2] ?? "100", 10);
const frustrationActionLimit = Number.parseInt(process.argv[3] ?? "500", 10);
console.log(JSON.stringify(evaluateAiDifficulties({ seeds, frustrationActionLimit }), null, 2));
