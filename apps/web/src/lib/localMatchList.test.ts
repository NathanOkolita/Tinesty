import assert from "node:assert/strict";
import test from "node:test";
import { buildLocalMatchList } from "./localMatchList.ts";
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
  assert.equal(entries[0]?.progressLabel, "Turn 4");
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
