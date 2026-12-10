import assert from "node:assert/strict";
import test from "node:test";

import { analyzeBoardPotential } from "./boardPotential.ts";

test("estimates potential from the board's actual letter inventory", () => {
  const grid = [
    ["C", "A", "T", null],
    ["D", "O", "G", null],
  ];
  const result = analyzeBoardPotential(
    grid,
    new Set(["cat", "dog", "coat", "goat", "zebra"]),
  );

  assert.equal(result.formableWordCount, 4);
  assert.equal(result.longestFormableWord, 4);
  assert(result.potentialWordCount > 0);
  assert(result.projectedHighScore > 0);
  assert.deepEqual(result.possibleWords, ["cat", "coat", "dog", "goat"]);
});

test("returns zeroes for a board without usable letters", () => {
  assert.deepEqual(analyzeBoardPotential([[null]], new Set(["word"])), {
    formableWordCount: 0,
    potentialWordCount: 0,
    projectedHighScore: 0,
    longestFormableWord: 0,
    possibleWords: [],
  });
});
