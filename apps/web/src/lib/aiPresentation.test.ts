import assert from "node:assert/strict";
import test from "node:test";
import { aiPresentationDelay } from "./aiPresentation.ts";

test("shared AI presentation speeds become progressively faster", () => {
  assert.deepEqual(
    [aiPresentationDelay(1), aiPresentationDelay(2), aiPresentationDelay(4), aiPresentationDelay("instant")],
    [900, 500, 250, 0],
  );
});
