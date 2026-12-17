import assert from "node:assert/strict";
import test from "node:test";
import {
  captureCompatibilityStorage,
  COMPATIBILITY_STORAGE_DEFINITIONS,
  LOCAL_STORAGE_KEYS,
} from "./storageCompatibility.ts";

test("compatibility storage keys are unique and retain historical names", () => {
  const definitions = COMPATIBILITY_STORAGE_DEFINITIONS;
  assert.equal(definitions.length, 25);
  assert.equal(new Set(definitions.map(({ key }) => key)).size, definitions.length);
  assert.equal(LOCAL_STORAGE_KEYS.developmentPlayerKey, "word-shuffle:development-player-key");
  assert.equal(LOCAL_STORAGE_KEYS.wordSlideStats, "word-shuffle:stats");
  assert.equal(LOCAL_STORAGE_KEYS.investmentOfflineGame, "tinesty:investment-dynasty:offline-game:v1");
  assert.equal(LOCAL_STORAGE_KEYS.bustedOfflineGame, "tinesty:high-roller:offline-game:v1");
  assert.equal(LOCAL_STORAGE_KEYS.transportGuidedTutorial, "tinesty:transport-tinesty:guided-tutorial:v1");
});

test("snapshot preserves exact raw values including malformed data", () => {
  const source = new Map<string, string>([
    [LOCAL_STORAGE_KEYS.wordSlideStats, "{not-valid-json"],
    [LOCAL_STORAGE_KEYS.musicVolume, "0.35"],
  ]);
  const snapshot = captureCompatibilityStorage({
    getItem: (key) => source.get(key) ?? null,
  });

  assert.deepEqual(snapshot, {
    format: "tinesty-local-storage-compatibility",
    version: 1,
    values: {
      [LOCAL_STORAGE_KEYS.wordSlideStats]: "{not-valid-json",
      [LOCAL_STORAGE_KEYS.musicVolume]: "0.35",
    },
  });
  assert.equal(source.get(LOCAL_STORAGE_KEYS.wordSlideStats), "{not-valid-json");
});

test("manual backup policy excludes device and development identifiers", () => {
  const excluded = COMPATIBILITY_STORAGE_DEFINITIONS
    .filter(({ includeInManualBackup }) => !includeInManualBackup)
    .map(({ key }) => key);
  assert.deepEqual(excluded, [
    LOCAL_STORAGE_KEYS.developmentPlayerKey,
    LOCAL_STORAGE_KEYS.visitorId,
    LOCAL_STORAGE_KEYS.wordSlideStats,
    LOCAL_STORAGE_KEYS.interstitialAdState,
    LOCAL_STORAGE_KEYS.preferredPlayerAnimal,
    LOCAL_STORAGE_KEYS.investmentOfflineGame,
    LOCAL_STORAGE_KEYS.bustedOfflineGame,
  ]);
});

test("future migration retires all current-version game data", () => {
  const retired = COMPATIBILITY_STORAGE_DEFINITIONS
    .filter(({ futureMigration }) => futureMigration === "retire")
    .map(({ key }) => key);
  assert.ok(retired.includes(LOCAL_STORAGE_KEYS.wordSlideStats));
  assert.ok(retired.includes(LOCAL_STORAGE_KEYS.investmentOfflineGame));
  assert.ok(retired.includes(LOCAL_STORAGE_KEYS.bustedOfflineGame));
  assert.equal(
    COMPATIBILITY_STORAGE_DEFINITIONS.find(
      ({ key }) => key === LOCAL_STORAGE_KEYS.localProfiles,
    )?.futureMigration,
    "import",
  );
});
