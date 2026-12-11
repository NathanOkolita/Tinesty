import assert from "node:assert/strict";
import test from "node:test";
import { AI_OPPONENTS, getAiOpponent, getAiOpponentForSeat } from "./aiRoster.ts";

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
