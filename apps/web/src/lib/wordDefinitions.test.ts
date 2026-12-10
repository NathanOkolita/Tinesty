import assert from "node:assert/strict";
import test from "node:test";

import { hideAnswerInDefinition } from "./wordDefinitions.ts";

test("removes the answer from a Lightning definition regardless of case", () => {
  const clue = hideAnswerInDefinition("A TONER changes a photographic print.", "toner");

  assert.equal(clue, "A changes a photographic print.");
  assert.doesNotMatch(clue, /toner/i);
});

test("removes the answer when it appears inside a longer word", () => {
  const clue = hideAnswerInDefinition("music provided by a jukebox", "juke");

  assert.equal(clue, "music provided by a box");
  assert.doesNotMatch(clue, /juke/i);
});

test("uses a safe fallback when the definition is only the answer", () => {
  assert.equal(
    hideAnswerInDefinition("word", "word"),
    "Definition clue unavailable for this word.",
  );
});
