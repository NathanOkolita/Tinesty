import assert from "node:assert/strict";
import test from "node:test";
import { createRecoveryBackup, recoveryBackupFilename, serializeRecoveryBackup } from "./recoveryBackup.ts";
import { LOCAL_STORAGE_KEYS } from "./storageCompatibility.ts";

function storageWith(values: Record<string, string>) {
  return { getItem: (key: string) => values[key] ?? null };
}

test("recovery export preserves exact preferences and profile bytes", () => {
  const malformedProfiles = "{not valid json";
  const backup = createRecoveryBackup(storageWith({
    [LOCAL_STORAGE_KEYS.localProfiles]: malformedProfiles,
    [LOCAL_STORAGE_KEYS.soundVolume]: "0.35",
  }), new Date("2026-12-10T12:34:56.000Z"));

  assert.equal(backup.createdAt, "2026-12-10T12:34:56.000Z");
  assert.equal(backup.values[LOCAL_STORAGE_KEYS.localProfiles], malformedProfiles);
  assert.equal(backup.values[LOCAL_STORAGE_KEYS.soundVolume], "0.35");
  assert.match(serializeRecoveryBackup(backup), /tinesty-preferences-and-profiles/);
});

test("recovery export excludes all current-version game records and device state", () => {
  const values = Object.fromEntries(Object.values(LOCAL_STORAGE_KEYS).map((key) => [key, `value:${key}`]));
  const backup = createRecoveryBackup(storageWith(values));

  for (const excluded of [
    LOCAL_STORAGE_KEYS.wordSlideStats,
    LOCAL_STORAGE_KEYS.investmentOfflineGame,
    LOCAL_STORAGE_KEYS.bustedOfflineGame,
    LOCAL_STORAGE_KEYS.visitorId,
    LOCAL_STORAGE_KEYS.developmentPlayerKey,
    LOCAL_STORAGE_KEYS.interstitialAdState,
  ]) {
    assert.equal(backup.values[excluded], undefined);
  }
  assert.equal(backup.values[LOCAL_STORAGE_KEYS.localProfiles], `value:${LOCAL_STORAGE_KEYS.localProfiles}`);
});

test("recovery export uses a stable date-based filename", () => {
  assert.equal(
    recoveryBackupFilename(new Date("2026-12-10T23:59:59.000Z")),
    "tinesty-preferences-2026-12-10.json",
  );
});
