import assert from "node:assert/strict";
import test from "node:test";
import {
  createRecoveryBackup,
  clearPreferenceMirror,
  parseRecoveryBackup,
  recoveryBackupFilename,
  recoveryBackupStorage,
  replaceRecoveryMirror,
  serializeRecoveryBackup,
} from "./recoveryBackup.ts";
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

test("recovery import accepts only the versioned preferences and profiles format", () => {
  const backup = createRecoveryBackup(storageWith({
    [LOCAL_STORAGE_KEYS.localProfiles]: JSON.stringify({
      version: 1,
      activeProfileId: "player-1",
      profiles: [{
        id: "player-1",
        displayName: "Player One",
        createdAt: "2026-12-10T01:00:00.000Z",
        updatedAt: "2026-12-10T01:00:00.000Z",
      }],
    }),
    [LOCAL_STORAGE_KEYS.musicEnabled]: "on",
  }), new Date("2026-12-10T12:34:56.000Z"));
  const parsed = parseRecoveryBackup(serializeRecoveryBackup(backup));

  assert.equal(recoveryBackupStorage(parsed).getItem(LOCAL_STORAGE_KEYS.musicEnabled), "on");
  assert.throws(
    () => parseRecoveryBackup(JSON.stringify({ ...backup, values: { [LOCAL_STORAGE_KEYS.wordSlideStats]: "{}" } })),
    /unsupported data/,
  );
  assert.throws(() => parseRecoveryBackup("{broken"), /not valid JSON/);
});

test("recovery mirror replacement removes omitted settings and retains authoritative profiles", () => {
  const values = new Map<string, string>([
    [LOCAL_STORAGE_KEYS.soundVolume, "0.9"],
    [LOCAL_STORAGE_KEYS.musicEnabled, "on"],
  ]);
  const storage = {
    removeItem: (key: string) => { values.delete(key); },
    setItem: (key: string, value: string) => { values.set(key, value); },
  };
  const profiles = {
    version: 1 as const,
    activeProfileId: "retained",
    profiles: [{
      id: "retained",
      displayName: "Retained Player",
      createdAt: "2026-12-10T01:00:00.000Z",
      updatedAt: "2026-12-10T01:00:00.000Z",
    }],
  };

  replaceRecoveryMirror(storage, profiles, { [LOCAL_STORAGE_KEYS.musicEnabled]: "off" });

  assert.equal(values.has(LOCAL_STORAGE_KEYS.soundVolume), false);
  assert.equal(values.get(LOCAL_STORAGE_KEYS.musicEnabled), "off");
  assert.deepEqual(JSON.parse(values.get(LOCAL_STORAGE_KEYS.localProfiles) ?? ""), profiles);
});

test("preference reset leaves local profiles and retired game data untouched", () => {
  const values = new Map<string, string>([
    [LOCAL_STORAGE_KEYS.musicEnabled, "on"],
    [LOCAL_STORAGE_KEYS.localRetention, "30"],
    [LOCAL_STORAGE_KEYS.localProfiles, "profiles"],
    [LOCAL_STORAGE_KEYS.investmentOfflineGame, "game"],
  ]);
  clearPreferenceMirror({ removeItem: (key) => { values.delete(key); } });

  assert.equal(values.has(LOCAL_STORAGE_KEYS.musicEnabled), false);
  assert.equal(values.has(LOCAL_STORAGE_KEYS.localRetention), false);
  assert.equal(values.get(LOCAL_STORAGE_KEYS.localProfiles), "profiles");
  assert.equal(values.get(LOCAL_STORAGE_KEYS.investmentOfflineGame), "game");
});
