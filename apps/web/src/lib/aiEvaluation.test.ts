import assert from "node:assert/strict";
import test from "node:test";
import { AI_DIFFICULTIES, evaluateAiDifficulties } from "./aiEvaluation.ts";

test("mixed AI evaluation rotates every difficulty through equal sample counts", () => {
  const result = evaluateAiDifficulties({ seeds: 2, frustrationActionLimit: 100 });
  assert.equal(result.metadata.gamesPerEngine, 6);
  assert.equal(result.metadata.frustrationFinishedGames + result.metadata.frustrationBoundedGames, 6);
  for (const difficulty of AI_DIFFICULTIES) {
    assert.equal(result.runDown[difficulty].samples, 6);
    assert.equal(result.frustration[difficulty].samples, 6);
    assert.equal(result.busted[difficulty].samples, 6);
    assert.equal(result.investmentTinesty[difficulty].samples, 6);
    assert.ok(result.runDown[difficulty].averagePlace != null);
    assert.ok(result.frustration[difficulty].averageCompletedStages != null);
    assert.ok(result.busted[difficulty].averagePlace != null);
    assert.ok(result.busted[difficulty].averageScore != null);
    assert.ok(result.investmentTinesty[difficulty].averagePlace != null);
    assert.ok(result.investmentTinesty[difficulty].averageScore != null);
  }
  assert.equal(AI_DIFFICULTIES.reduce((total, difficulty) => total + result.runDown[difficulty].wins, 0), 6);
  assert.equal(AI_DIFFICULTIES.reduce((total, difficulty) => total + result.busted[difficulty].wins, 0), 6);
});
