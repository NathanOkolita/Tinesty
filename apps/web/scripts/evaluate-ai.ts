import { evaluateAiDifficulties, evaluateAiPersonalities, evaluateBustedPersonalities } from "../src/lib/aiEvaluation.ts";

const mode = process.argv[2] === "personalities" || process.argv[2] === "busted-personalities" ? process.argv[2] : "difficulties";
const offset = mode === "difficulties" ? 0 : 1;
const seeds = Number.parseInt(process.argv[2 + offset] ?? (mode === "difficulties" ? "100" : "5"), 10);
const frustrationActionLimit = Number.parseInt(process.argv[3 + offset] ?? "500", 10);
const result = mode === "busted-personalities"
  ? evaluateBustedPersonalities({ seeds })
  : mode === "personalities"
    ? evaluateAiPersonalities({ seeds, frustrationActionLimit })
    : evaluateAiDifficulties({ seeds, frustrationActionLimit });
console.log(JSON.stringify(result, null, 2));
