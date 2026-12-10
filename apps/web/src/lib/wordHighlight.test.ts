import assert from "node:assert/strict";
import test from "node:test";

import { computeGameScore } from "./wordHighlight.ts";

test("awards completion and whole-second time bonuses when every tile is in a word", () => {
  const score = computeGameScore([["C", "A", "T"]], new Set(["cat"]), 12_900);
  assert.equal(score.allTilesUsed, true);
  assert.equal(score.completionBonus, 5_000);
  assert.equal(score.timeBonus, 6_000);
  assert.equal(score.finalScore, 11_030);
});

test("does not award completion bonuses while any tile is outside a valid word", () => {
  const score = computeGameScore([["C", "A", "T", null, "X"]], new Set(["cat"]), 12_000);
  assert.equal(score.allTilesUsed, false);
  assert.equal(score.completionBonus, 0);
  assert.equal(score.timeBonus, 0);
  assert.equal(score.finalScore, 30);
});
