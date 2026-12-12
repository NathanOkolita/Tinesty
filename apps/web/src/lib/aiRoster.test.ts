import assert from "node:assert/strict";
import test from "node:test";
import { AI_OPPONENTS, defaultAiSeatConfigurations, getAiOpponent, getAiOpponentForSeat, reconcileAiSeatConfigurations, validateAiSeatConfigurations } from "./aiRoster.ts";

test("shared roster contains the twelve approved Dickens opponents in stable order", () => {
  assert.deepEqual(
    AI_OPPONENTS.map(({ id, name, personality }) => ({ id, name, personality })),
    [
      { id: "herbert-pocket", name: "Herbert Pocket", personality: "enterprising" },
      { id: "betsey-trotwood", name: "Betsey Trotwood", personality: "conservative" },
      { id: "inspector-bucket", name: "Inspector Bucket", personality: "analytical" },
      { id: "ralph-nickleby", name: "Ralph Nickleby", personality: "aggressive" },
      { id: "esther-summerson", name: "Esther Summerson", personality: "balanced" },
      { id: "samuel-pickwick", name: "Samuel Pickwick", personality: "methodical" },
      { id: "wilkins-micawber", name: "Wilkins Micawber", personality: "optimistic" },
      { id: "sam-weller", name: "Sam Weller", personality: "resourceful" },
      { id: "estella", name: "Estella", personality: "calculating" },
      { id: "agnes-wickfield", name: "Agnes Wickfield", personality: "patient" },
      { id: "thomas-gradgrind", name: "Thomas Gradgrind", personality: "mathematical" },
      { id: "arthur-clennam", name: "Arthur Clennam", personality: "cautious" },
    ],
  );
  assert.equal(new Set(AI_OPPONENTS.map(({ id }) => id)).size, 12);
  assert.equal(new Set(AI_OPPONENTS.map(({ name }) => name)).size, 12);
});

test("stable lookup and seat assignment are deterministic", () => {
  assert.equal(getAiOpponent("estella")?.personality, "calculating");
  assert.equal(getAiOpponentForSeat(0).id, "herbert-pocket");
  assert.equal(getAiOpponentForSeat(12).id, "herbert-pocket");
  assert.throws(() => getAiOpponentForSeat(-1), /non-negative integer/);
});

test("computer seat configurations default uniquely and validate difficulty", () => {
  const configurations = defaultAiSeatConfigurations(4);
  assert.equal(new Set(configurations.map(({ opponentId }) => opponentId)).size, 4);
  assert.equal(configurations.every(({ difficulty }) => difficulty === "intermediate"), true);
  assert.deepEqual(validateAiSeatConfigurations(configurations, 4), configurations);
  assert.throws(() => validateAiSeatConfigurations([configurations[0]!, configurations[0]!], 2), /different approved/);
});

test("computer seat reconciliation preserves choices and repairs duplicate opponents", () => {
  const first = defaultAiSeatConfigurations(2);
  const expanded = reconcileAiSeatConfigurations([
    { ...first[1]!, difficulty: "expert" },
    { ...first[1]!, difficulty: "beginner" },
  ], 3);
  assert.equal(expanded[0]!.opponentId, first[1]!.opponentId);
  assert.equal(expanded[0]!.difficulty, "expert");
  assert.equal(new Set(expanded.map(({ opponentId }) => opponentId)).size, 3);
});
