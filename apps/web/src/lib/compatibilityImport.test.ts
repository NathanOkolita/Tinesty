import assert from "node:assert/strict";
import test from "node:test";
import {
  ACTIVE_LOCAL_PROFILE_PREFERENCE,
  applyCompatibilityImport,
  COMPATIBILITY_IMPORT_SOURCE,
  createCompatibilityImportPlan,
} from "./compatibilityImport.ts";
import { LOCAL_STORAGE_KEYS } from "./storageCompatibility.ts";

function storageWith(values: Record<string, string>) {
  return { getItem: (key: string) => values[key] ?? null };
}

const profileState = JSON.stringify({
  version: 1,
  activeProfileId: "player-1",
  profiles: [{
    id: "player-1",
    displayName: "Player One",
    createdAt: "2026-12-10T01:00:00.000Z",
    updatedAt: "2026-12-10T01:00:00.000Z",
  }],
});

test("compatibility import plans include only validated preferences and profiles", () => {
  const plan = createCompatibilityImportPlan(storageWith({
    [LOCAL_STORAGE_KEYS.localProfiles]: profileState,
    [LOCAL_STORAGE_KEYS.soundEnabled]: "on",
    [LOCAL_STORAGE_KEYS.soundVolume]: "0.25",
    [LOCAL_STORAGE_KEYS.boardColor]: "#AABBCC",
    [LOCAL_STORAGE_KEYS.investmentOfflineGame]: "legacy game must not move",
    [LOCAL_STORAGE_KEYS.wordSlideStats]: "legacy stats must not move",
  }));

  assert.equal(plan.profiles.length, 1);
  assert.equal(plan.activeProfileId, "player-1");
  assert.deepEqual(plan.preferences, [
    { key: LOCAL_STORAGE_KEYS.soundEnabled, value: true },
    { key: LOCAL_STORAGE_KEYS.soundVolume, value: 0.25 },
    { key: LOCAL_STORAGE_KEYS.boardColor, value: "#aabbcc" },
  ]);
  assert.equal(JSON.stringify(plan).includes("legacy game"), false);
  assert.equal(JSON.stringify(plan).includes("legacy stats"), false);
});

test("invalid preferences and corrupt profiles block import without normalization", () => {
  assert.throws(
    () => createCompatibilityImportPlan(storageWith({
      [LOCAL_STORAGE_KEYS.localProfiles]: profileState,
      [LOCAL_STORAGE_KEYS.preferredPlayerAnimal]: "Not an approved animal",
    })),
    /invalid preference/,
  );
  assert.throws(
    () => createCompatibilityImportPlan(storageWith({
      [LOCAL_STORAGE_KEYS.localProfiles]: profileState,
      [LOCAL_STORAGE_KEYS.soundVolume]: "loud",
    })),
    /invalid preference/,
  );
  assert.throws(
    () => createCompatibilityImportPlan(storageWith({
      [LOCAL_STORAGE_KEYS.localProfiles]: "{broken",
    })),
    /require recovery/,
  );
});

test("compatibility import writes profiles, preferences, active profile, and marker atomically", async () => {
  const plan = createCompatibilityImportPlan(storageWith({
    [LOCAL_STORAGE_KEYS.localProfiles]: profileState,
    [LOCAL_STORAGE_KEYS.musicEnabled]: "off",
  }));
  let tasks: Array<{ statement: string; values?: unknown[] }> = [];
  const result = await applyCompatibilityImport({
    query: async () => ({ values: [] }),
    executeTransaction: async (next) => { tasks = next; },
  }, plan, "2026-12-10T02:00:00.000Z");

  assert.equal(result.status, "imported");
  assert.equal(tasks.length, 4);
  assert.equal(tasks.some(({ values }) => values?.includes(ACTIVE_LOCAL_PROFILE_PREFERENCE)), true);
  assert.equal(tasks.some(({ values }) => values?.includes(COMPATIBILITY_IMPORT_SOURCE)), true);
  assert.equal(tasks.some(({ values }) => values?.includes(LOCAL_STORAGE_KEYS.investmentOfflineGame)), false);
});

test("a completed marker with the same source signature skips all writes", async () => {
  const plan = createCompatibilityImportPlan(storageWith({
    [LOCAL_STORAGE_KEYS.localProfiles]: profileState,
  }));
  let executed = false;
  const result = await applyCompatibilityImport({
    query: async () => ({
      values: [{ status: "completed", details_json: JSON.stringify({ signature: plan.signature }) }],
    }),
    executeTransaction: async () => { executed = true; },
  }, plan, "2026-12-10T02:00:00.000Z");

  assert.equal(result.status, "unchanged");
  assert.equal(executed, false);
});

test("forced recovery reapplies a matching rollback source atomically", async () => {
  const plan = createCompatibilityImportPlan(storageWith({
    [LOCAL_STORAGE_KEYS.localProfiles]: profileState,
    [LOCAL_STORAGE_KEYS.musicEnabled]: "on",
  }));
  let queried = false;
  let tasks: Array<{ statement: string; values?: unknown[] }> = [];
  const result = await applyCompatibilityImport({
    query: async () => {
      queried = true;
      return {
        values: [{ status: "completed", details_json: JSON.stringify({ signature: plan.signature }) }],
      };
    },
    executeTransaction: async (next) => { tasks = next; },
  }, plan, "2026-12-10T03:00:00.000Z", { force: true });

  assert.equal(queried, false);
  assert.equal(result.status, "imported");
  assert.match(tasks[0]?.statement ?? "", /DELETE FROM preferences/);
  assert.equal(tasks[0]?.values?.includes(LOCAL_STORAGE_KEYS.soundVolume), true);
  assert.equal(tasks.some(({ values }) => values?.includes(LOCAL_STORAGE_KEYS.musicEnabled)), true);
  assert.equal(tasks.some(({ values }) => values?.includes(COMPATIBILITY_IMPORT_SOURCE)), true);
});

test("forced recovery propagates transaction failure and preserves its source", async () => {
  const source = {
    [LOCAL_STORAGE_KEYS.localProfiles]: profileState,
    [LOCAL_STORAGE_KEYS.musicEnabled]: "off",
  };
  const unchangedSource = structuredClone(source);
  const plan = createCompatibilityImportPlan(storageWith(source));
  let attempts = 0;

  await assert.rejects(
    applyCompatibilityImport({
      query: async () => ({ values: [] }),
      executeTransaction: async (tasks) => {
        attempts += 1;
        assert.match(tasks[0]?.statement ?? "", /DELETE FROM preferences/);
        throw new Error("simulated transaction failure");
      },
    }, plan, "2026-12-10T04:00:00.000Z", { force: true }),
    /simulated transaction failure/,
  );

  assert.equal(attempts, 1);
  assert.deepEqual(source, unchangedSource);
});

test("manual recovery prunes only unreferenced profiles absent from the backup", async () => {
  const plan = createCompatibilityImportPlan(storageWith({
    [LOCAL_STORAGE_KEYS.localProfiles]: profileState,
  }));
  let tasks: Array<{ statement: string; values?: unknown[] }> = [];

  await applyCompatibilityImport({
    query: async () => ({ values: [] }),
    executeTransaction: async (next) => { tasks = next; },
  }, plan, "2026-12-10T05:00:00.000Z", {
    force: true,
    pruneUnreferencedProfiles: true,
  });

  const prune = tasks.find(({ statement }) => /DELETE FROM local_profiles/.test(statement));
  assert.ok(prune);
  assert.match(prune.statement, /NOT EXISTS \(SELECT 1 FROM game_saves/);
  assert.match(prune.statement, /NOT EXISTS \(SELECT 1 FROM statistics/);
  assert.deepEqual(prune.values, ["player-1"]);
});
