import assert from "node:assert/strict";
import test from "node:test";
import { applyLocalCareerResult, emptyLocalGameCareer, localCareerCompletionKey, localCareerSeatProfiles, parseLocalGameCareer } from "./localCareer.ts";

test("local careers accumulate only positive progress and permanent achievements", () => {
  let career = emptyLocalGameCareer("high-roller", "2026-01-01T00:00:00.000Z");
  for (let index = 0; index < 10; index += 1) career = applyLocalCareerResult(career, {
    gameId: "high-roller", completionKey: String(index), won: index === 0,
    personalBest: { label: "Best bank", value: 100 + index, unit: "points", direction: "max" },
    opponentIds: ["herbert-pocket"], defeatedOpponentIds: index === 0 ? ["herbert-pocket"] : [],
    achievementIds: index === 0 ? ["high-roller:exact-finish"] : [],
  });
  assert.equal(career.gamesCompleted, 10);
  assert.equal(career.wins, 1);
  assert.equal(career.personalBest?.value, 109);
  assert.deepEqual(career.achievements, ["completed:10", "defeated:herbert-pocket", "high-roller:exact-finish"]);
  assert.deepEqual(career.opponents["herbert-pocket"], { gamesCompleted: 10, wins: 1 });
  assert.deepEqual(parseLocalGameCareer(career, "high-roller"), career);
});

test("local seat attribution uses explicit profile names and only falls back for one human", () => {
  const profiles = [{ id: "one", displayName: "Brave Bear" }, { id: "two", displayName: "Calm Fox" }];
  assert.deepEqual(localCareerSeatProfiles(["Brave Bear", "Quick Owl"], profiles, "one"), [{ playerName: "Brave Bear", profileId: "one" }]);
  assert.deepEqual(localCareerSeatProfiles(["Quick Owl"], profiles, "one"), [{ playerName: "Quick Owl", profileId: "one" }]);
  assert.deepEqual(localCareerSeatProfiles(["Quick Owl", "Bold Lynx"], profiles, "one"), []);
});

test("minimum personal bests improve downward and completion keys are deterministic", () => {
  const result = { gameId: "frustration", completionKey: "one", won: true, personalBest: { label: "Lowest score", value: 20, unit: "points", direction: "min" as const } };
  const first = applyLocalCareerResult(null, result);
  const second = applyLocalCareerResult(first, { ...result, completionKey: "two", personalBest: { ...result.personalBest, value: 12 } });
  assert.equal(second.personalBest?.value, 12);
  assert.equal(localCareerCompletionKey("frustration", { winner: "a" }), localCareerCompletionKey("frustration", { winner: "a" }));
  assert.notEqual(localCareerCompletionKey("frustration", { winner: "a" }), localCareerCompletionKey("frustration", { winner: "b" }));
});
