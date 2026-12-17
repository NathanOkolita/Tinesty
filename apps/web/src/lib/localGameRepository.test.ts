import assert from "node:assert/strict";
import test from "node:test";
import {
  deleteBrowserGameSavesForProfile,
  deleteBrowserGameSave,
  parseBrowserGameSaves,
  readBrowserGameSave,
  summarizeBrowserGameSaves,
  writeBrowserGameSave,
  type LocalGameSave,
} from "./localGameRepository.ts";

function memoryStorage(initial: string | null = null) {
  let value = initial;
  return {
    getItem: () => value,
    setItem: (_key: string, next: string) => { value = next; },
    value: () => value,
  };
}

const save: LocalGameSave<{ turn: number }> = {
  id: "run-down:player-1",
  gameId: "run-down",
  profileId: "player-1",
  rulesVersion: "run-down-local-1",
  status: "active",
  progressLabel: "Turn 4",
  state: { turn: 4 },
  createdAt: "2026-12-11T10:00:00.000Z",
  updatedAt: "2026-12-11T10:05:00.000Z",
};

test("browser development saves round-trip through the shared envelope", () => {
  const storage = memoryStorage();
  writeBrowserGameSave(storage, save);
  const restored = readBrowserGameSave(storage, save.id, (value) => {
    if (!value || typeof value !== "object" || (value as { turn?: unknown }).turn !== 4) throw new Error("invalid");
    return value as { turn: number };
  });
  assert.deepEqual(restored, save);
});

test("removing a browser player deletes only that player's game saves", () => {
  const other = { ...save, id: "busted:player-2", profileId: "player-2" };
  const storage = memoryStorage(JSON.stringify([save, other]));
  deleteBrowserGameSavesForProfile(storage, "player-1");
  assert.deepEqual(parseBrowserGameSaves(storage.value()), [other]);
});

test("removing one local game is explicit and profile scoped", () => {
  const other = { ...save, id: "busted:player-2", profileId: "player-2" };
  const storage = memoryStorage(JSON.stringify([save, other]));
  assert.equal(deleteBrowserGameSave(storage, save.id, "player-2"), false);
  assert.deepEqual(parseBrowserGameSaves(storage.value()), [save, other]);
  assert.equal(deleteBrowserGameSave(storage, save.id, "player-1"), true);
  assert.deepEqual(parseBrowserGameSaves(storage.value()), [other]);
});

test("upsert replaces one save without changing another", () => {
  const storage = memoryStorage();
  writeBrowserGameSave(storage, save);
  writeBrowserGameSave(storage, { ...save, id: "other", updatedAt: "2026-12-11T10:06:00.000Z" });
  writeBrowserGameSave(storage, { ...save, state: { turn: 5 }, updatedAt: "2026-12-11T10:07:00.000Z" });
  const records = parseBrowserGameSaves(storage.value());
  assert.equal(records.length, 2);
  assert.deepEqual(records.find(({ id }) => id === save.id)?.state, { turn: 5 });
});

test("corrupt browser save collections fail read-only instead of resetting", () => {
  const storage = memoryStorage("{not-json");
  assert.throws(() => readBrowserGameSave(storage, save.id, (value) => value), /requires recovery/);
  assert.equal(storage.value(), "{not-json");
});

test("state validation failures propagate without rewriting the stored bytes", () => {
  const storage = memoryStorage(JSON.stringify([save]));
  const before = storage.value();
  assert.throws(() => readBrowserGameSave(storage, save.id, () => { throw new Error("bad game state"); }), /bad game state/);
  assert.equal(storage.value(), before);
});

test("save summaries are profile-scoped, newest-first, and do not expose state", () => {
  const guest = { ...save, id: "frustration:guest", gameId: "frustration", profileId: null, updatedAt: "2026-12-11T10:08:00.000Z" };
  const other = { ...save, id: "busted:player-2", gameId: "high-roller", profileId: "player-2", updatedAt: "2026-12-11T10:09:00.000Z" };
  const storage = memoryStorage(JSON.stringify([save, guest, other]));
  const player = summarizeBrowserGameSaves(storage, "player-1");
  assert.deepEqual(player.map(({ gameId }) => gameId), ["run-down"]);
  assert.equal("state" in player[0]!, false);
  assert.equal(player[0]?.progressLabel, "Turn 4");
  assert.deepEqual(summarizeBrowserGameSaves(storage, null).map(({ gameId }) => gameId), ["frustration"]);
});
