import assert from "node:assert/strict";
import test from "node:test";
import { createAiTurnGate } from "./aiTurnAdvance.ts";

test("AI turn gate accepts only one timer or tap claim per turn", () => {
  const gate = createAiTurnGate();
  assert.equal(gate.claim("round-1:turn-4:player-2"), true);
  assert.equal(gate.claim("round-1:turn-4:player-2"), false);
  assert.equal(gate.claim("round-1:turn-5:player-3"), true);
  assert.equal(gate.claim("round-1:turn-5:player-3"), false);
});

test("AI turn gate rejects an empty key", () => {
  assert.equal(createAiTurnGate().claim(""), false);
});
