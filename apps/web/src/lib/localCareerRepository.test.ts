import assert from "node:assert/strict";
import test from "node:test";
import { parseBrowserCareers, parseBrowserPlayPersonalities, recordBrowserCareerResult } from "./localCareerRepository.ts";

function memoryStorage() {
  const values = new Map<string, string>();
  return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); } };
}

test("browser career receipts make completed-game recording idempotent", () => {
  const storage = memoryStorage();
  const result = { gameId: "run-down", completionKey: "final-state-a", won: true } as const;
  recordBrowserCareerResult(storage, "profile-a", result, "2026-01-01T00:00:00.000Z");
  const repeated = recordBrowserCareerResult(storage, "profile-a", result, "2026-01-02T00:00:00.000Z");
  assert.equal(repeated.gamesCompleted, 1);
  assert.equal(repeated.wins, 1);
  const parsed = parseBrowserCareers(storage.getItem("tinesty:browser-careers:v1"));
  assert.equal(parsed.receipts.length, 1);
  const personality = parseBrowserPlayPersonalities(storage.getItem("tinesty:browser-play-personalities:v1"))["profile-a"];
  assert.equal(personality?.gamesCompleted, 1);
  assert.equal(personality?.wins, 1);
});
