import assert from "node:assert/strict";
import test from "node:test";
import { applyLocalPlayPersonalityResult, localPlayBiography, parseLocalPlayPersonality } from "./localPlayPersonality.ts";

test("play personality grows from completed games and describes only observed play", () => {
  const first = applyLocalPlayPersonalityResult(null, {
    gameId: "run-down", completionKey: "one", won: true, opponentIds: ["herbert-pocket"],
  }, "2026-01-01T00:00:00.000Z");
  const second = applyLocalPlayPersonalityResult(first, {
    gameId: "frustration", completionKey: "two", won: false, opponentIds: ["betsey-trotwood"],
  }, "2026-01-02T00:00:00.000Z");
  assert.equal(second.gamesCompleted, 2);
  assert.equal(second.wins, 1);
  assert.deepEqual(second.gameCounts, { "run-down": 1, frustration: 1 });
  assert.deepEqual(parseLocalPlayPersonality(second), second);
  assert.match(localPlayBiography(second), /versatile player/);
  assert.match(localPlayBiography(second), /2 completed games/);
});

test("a new player gets a welcoming biography without inferred traits", () => {
  assert.match(localPlayBiography(null), /story is just beginning/);
});
