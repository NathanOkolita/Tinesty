import assert from "node:assert/strict";
import test from "node:test";
import { buildLocalMatchList, publicLocalProgressLabel } from "./localMatchList.ts";
import type { LocalGameSaveSummary } from "./localGameRepository.ts";

function summary(overrides: Partial<LocalGameSaveSummary>): LocalGameSaveSummary {
  return {
    id: "save-1",
    gameId: "run-down",
    profileId: "local-1",
    rulesVersion: "test-1",
    status: "active",
    progressLabel: "Turn 4",
    createdAt: "2026-12-10T12:00:00.000Z",
    updatedAt: "2026-12-10T12:00:00.000Z",
    ...overrides,
  };
}

test("local match list includes only resumable registered games in recent order", () => {
  const entries = buildLocalMatchList([
    summary({ id: "older", gameId: "run-down" }),
    summary({ id: "newer", gameId: "frustration", updatedAt: "2026-12-11T12:00:00.000Z" }),
    summary({ id: "done", gameId: "high-roller", status: "completed" }),
    summary({ id: "unknown", gameId: "retired-game" }),
  ]);
  assert.deepEqual(entries.map(({ saveId, gameName, href }) => ({ saveId, gameName, href })), [
    { saveId: "newer", gameName: "Frustration", href: "/games/frustration" },
    { saveId: "older", gameName: "Run Down", href: "/games/run-down" },
  ]);
  assert.equal(entries.find(({ saveId }) => saveId === "older")?.progressLabel, "Turn 4");
  assert.equal(entries.find(({ saveId }) => saveId === "newer")?.progressLabel, undefined);
});

test("Word Slide mode save keys resume the correct route", () => {
  const entries = buildLocalMatchList([
    summary({ id: "word-slide-standard:local-1", gameId: "word-slide" }),
    summary({ id: "word-slide-lightning:local-1", gameId: "word-slide", updatedAt: "2026-12-10T13:00:00.000Z" }),
    summary({ id: "word-slide-waterfall:local-1", gameId: "word-slide", updatedAt: "2026-12-10T14:00:00.000Z" }),
  ]);
  assert.deepEqual(entries.map(({ gameName, href }) => ({ gameName, href })), [
    { gameName: "Word Slide — Waterfall", href: "/game/waterfall" },
    { gameName: "Word Slide — Lightning", href: "/game/lightning" },
    { gameName: "Word Slide", href: "/game" },
  ]);
});

test("Busted resume links identify the exact local save", () => {
  const [entry] = buildLocalMatchList([
    summary({ id: "high-roller:local player/1", gameId: "high-roller", rulesVersion: "high-roller-draft-5" }),
  ]);
  assert.equal(entry?.href, "/games/high-roller?resume=high-roller%3Alocal%20player%2F1");
});

test("Matches exposes only recognized public progress summaries", () => {
  const accepted = [
    ["word-slide", "Hard · Casual"],
    ["word-slide", "Stage 10 of 10"],
    ["word-slide", "1 unique word"],
    ["investment-dynasty", "Turn 12"],
    ["high-roller", "Turn 3 · extended"],
    ["transport-tinesty", "Village 2 of 4"],
    ["transport-tinesty", "Round 4 · Turn 13"],
    ["run-down", "Turn 5"],
    ["frustration", "Round 2 · Turn 9"],
  ] as const;
  for (const [gameId, label] of accepted) {
    assert.equal(publicLocalProgressLabel(gameId, label), label);
  }
});

test("Matches omits unrecognized or potentially private progress metadata", () => {
  const entries = buildLocalMatchList([
    summary({ id: "safe", gameId: "transport-tinesty", progressLabel: "Round 2 · Turn 6" }),
    summary({ id: "private", gameId: "run-down", progressLabel: "Turn 5 · hand: 2, 10, 10" }),
  ]);
  assert.equal(entries.find(({ saveId }) => saveId === "safe")?.progressLabel, "Round 2 · Turn 6");
  assert.equal(entries.find(({ saveId }) => saveId === "private")?.progressLabel, undefined);
  assert.equal(publicLocalProgressLabel("word-slide", "Stage 11 of 10"), undefined);
  assert.equal(publicLocalProgressLabel("frustration", undefined), undefined);
});
