import assert from "node:assert/strict";
import test from "node:test";
import { preferenceRawValue, preferenceSnapshotFromRows } from "./preferenceRepository.ts";
import { LOCAL_STORAGE_KEYS } from "./storageCompatibility.ts";

test("typed SQLite preferences convert to exact compatibility values", () => {
  assert.equal(preferenceRawValue(LOCAL_STORAGE_KEYS.soundEnabled, true), "on");
  assert.equal(preferenceRawValue(LOCAL_STORAGE_KEYS.soundVolume, 0.4), "0.4");
  assert.equal(preferenceRawValue(LOCAL_STORAGE_KEYS.boardColor, "#AABBCC"), "#aabbcc");
  assert.equal(preferenceRawValue(LOCAL_STORAGE_KEYS.aiAnimationSpeed, 4), "4");
});

test("SQLite preference rows are validated and unrelated rows are ignored", () => {
  assert.deepEqual(preferenceSnapshotFromRows([
    { preference_key: LOCAL_STORAGE_KEYS.musicEnabled, value_json: "false" },
    { preference_key: LOCAL_STORAGE_KEYS.musicCategory, value_json: JSON.stringify("Techno") },
    { preference_key: "tinesty:active-local-profile-id:v1", value_json: JSON.stringify("player-1") },
  ]), {
    [LOCAL_STORAGE_KEYS.musicEnabled]: "off",
    [LOCAL_STORAGE_KEYS.musicCategory]: "Techno",
  });
});

test("corrupt or out-of-range SQLite preferences require recovery", () => {
  assert.throws(() => preferenceSnapshotFromRows([
    { preference_key: LOCAL_STORAGE_KEYS.soundVolume, value_json: "2" },
  ]), /Invalid SQLite preference/);
  assert.throws(() => preferenceSnapshotFromRows([
    { preference_key: LOCAL_STORAGE_KEYS.musicEnabled, value_json: "not-json" },
  ]), /requires recovery/);
});

test("local retention accepts only the approved cleanup windows", () => {
  assert.equal(preferenceRawValue(LOCAL_STORAGE_KEYS.localRetention, 365), "365");
  assert.equal(preferenceRawValue(LOCAL_STORAGE_KEYS.localRetention, "unlimited"), "unlimited");
  assert.throws(() => preferenceRawValue(LOCAL_STORAGE_KEYS.localRetention, 7), /Invalid SQLite preference/);
});
