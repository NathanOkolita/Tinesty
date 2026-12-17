import { Capacitor } from "@capacitor/core";
import { DEVICE_PREFERENCE_OWNER } from "./compatibilityImport.ts";
import { PLAYER_ANIMAL_NAMES } from "./playerAnimals.ts";
import {
  COMPATIBILITY_STORAGE_DEFINITIONS,
  LOCAL_STORAGE_KEYS,
  type CompatibilityStorageKey,
} from "./storageCompatibility.ts";
import { withTinestyDatabase } from "./nativeDatabase.ts";

export type PreferenceValue = boolean | number | string;
export type PreferenceWrite = {
  key: CompatibilityStorageKey;
  value: PreferenceValue;
  raw: string;
};

export const SUPPORTED_PREFERENCE_KEYS: readonly CompatibilityStorageKey[] =
  COMPATIBILITY_STORAGE_DEFINITIONS
    .filter(({ kind, futureMigration }) => kind === "preference" && futureMigration === "import")
    .map(({ key }) => key);

const eligibleKeys = new Set<CompatibilityStorageKey>(SUPPORTED_PREFERENCE_KEYS);

const onOffKeys = new Set<CompatibilityStorageKey>([
  LOCAL_STORAGE_KEYS.soundEnabled,
  LOCAL_STORAGE_KEYS.musicEnabled,
  LOCAL_STORAGE_KEYS.hapticsEnabled,
  LOCAL_STORAGE_KEYS.highContrast,
  LOCAL_STORAGE_KEYS.reducedMotion,
]);

const trueFalseKeys = new Set<CompatibilityStorageKey>([
  LOCAL_STORAGE_KEYS.investmentGuidedPrompts,
  LOCAL_STORAGE_KEYS.investmentGuidedIntroSeen,
  LOCAL_STORAGE_KEYS.transportGuidedTutorial,
  LOCAL_STORAGE_KEYS.transportGuidedTutorialSeen,
]);

const volumeKeys = new Set<CompatibilityStorageKey>([
  LOCAL_STORAGE_KEYS.soundVolume,
  LOCAL_STORAGE_KEYS.musicVolume,
]);

const colorKeys = new Set<CompatibilityStorageKey>([
  LOCAL_STORAGE_KEYS.boardColor,
  LOCAL_STORAGE_KEYS.tileColor,
  LOCAL_STORAGE_KEYS.buttonColor,
]);

const musicCategories = new Set([
  "Classical Piano",
  "Techno",
  "Bluegrass",
  "Hip-Hop",
  "Country",
]);

export function preferenceRawValue(key: CompatibilityStorageKey, value: unknown): string {
  if (!eligibleKeys.has(key)) throw new Error(`Unsupported SQLite preference ${key}`);
  if (onOffKeys.has(key) && typeof value === "boolean") return value ? "on" : "off";
  if (trueFalseKeys.has(key) && typeof value === "boolean") return String(value);
  if (volumeKeys.has(key) && typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1) {
    return String(value);
  }
  if (colorKeys.has(key) && typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value)) {
    return value.toLowerCase();
  }
  if (key === LOCAL_STORAGE_KEYS.musicCategory && typeof value === "string" && musicCategories.has(value)) {
    return value;
  }
  if (key === LOCAL_STORAGE_KEYS.aiAnimationSpeed && (value === 1 || value === 2 || value === 4 || value === "instant")) {
    return String(value);
  }
  if (key === LOCAL_STORAGE_KEYS.localRetention && (value === 30 || value === 90 || value === 180 || value === 365 || value === "unlimited")) {
    return String(value);
  }
  if (key === LOCAL_STORAGE_KEYS.preferredPlayerAnimal && typeof value === "string" && (PLAYER_ANIMAL_NAMES as readonly string[]).includes(value)) {
    return value;
  }
  throw new Error(`Invalid SQLite preference ${key}`);
}

export function preferenceSnapshotFromRows(rows: unknown[]) {
  const values: Partial<Record<CompatibilityStorageKey, string>> = {};
  for (const item of rows) {
    const row = item as { preference_key?: unknown; value_json?: unknown };
    if (typeof row.preference_key !== "string" || !eligibleKeys.has(row.preference_key as CompatibilityStorageKey)) continue;
    if (typeof row.value_json !== "string") throw new Error("A SQLite preference value is invalid");
    let parsed: unknown;
    try {
      parsed = JSON.parse(row.value_json);
    } catch {
      throw new Error(`SQLite preference ${row.preference_key} requires recovery`);
    }
    const key = row.preference_key as CompatibilityStorageKey;
    values[key] = preferenceRawValue(key, parsed);
  }
  return values;
}

export async function readNativePreferenceSnapshot() {
  if (!Capacitor.isNativePlatform()) return null;
  return withTinestyDatabase(async (connection) => {
    const result = await connection.query(
      "SELECT preference_key, value_json FROM preferences WHERE owner_id = ?",
      [DEVICE_PREFERENCE_OWNER],
    );
    const rows = (result as { values?: unknown[] } | undefined)?.values;
    return preferenceSnapshotFromRows(Array.isArray(rows) ? rows : []);
  });
}

export async function writeNativePreferences(writes: PreferenceWrite[]) {
  for (const write of writes) {
    if (preferenceRawValue(write.key, write.value) !== write.raw) {
      throw new Error(`Preference mirror mismatch for ${write.key}`);
    }
  }
  if (!Capacitor.isNativePlatform()) return false;
  await withTinestyDatabase(async (connection) => {
    const now = new Date().toISOString();
    await connection.executeTransaction(writes.map((write) => ({
      statement: `INSERT INTO preferences (owner_id, preference_key, value_json, updated_at)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(owner_id, preference_key) DO UPDATE SET
          value_json = excluded.value_json,
          updated_at = excluded.updated_at`,
      values: [DEVICE_PREFERENCE_OWNER, write.key, JSON.stringify(write.value), now],
    })), true);
  });
  return true;
}
