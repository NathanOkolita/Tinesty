import { readLocalProfiles, type LocalProfile } from "./localProfiles.ts";
import {
  COMPATIBILITY_STORAGE_DEFINITIONS,
  LOCAL_STORAGE_KEYS,
  type CompatibilityStorageKey,
  type StorageReader,
} from "./storageCompatibility.ts";
import type { ManagedDatabaseConnection } from "./databaseLifecycle.ts";

export const COMPATIBILITY_IMPORT_SOURCE = "legacy-preferences-and-profiles";
export const COMPATIBILITY_IMPORT_VERSION = 2;
export const DEVICE_PREFERENCE_OWNER = "device";
export const ACTIVE_LOCAL_PROFILE_PREFERENCE = "tinesty:active-local-profile-id:v1";

type ImportedPreference = {
  key: CompatibilityStorageKey;
  value: boolean | number | string;
};

export type CompatibilityImportPlan = {
  signature: string;
  profiles: LocalProfile[];
  activeProfileId: string | null;
  preferences: ImportedPreference[];
};

export type CompatibilityImportResult = {
  status: "imported" | "unchanged";
  profileCount: number;
  preferenceCount: number;
};

const booleanPreferences = new Set<CompatibilityStorageKey>([
  LOCAL_STORAGE_KEYS.soundEnabled,
  LOCAL_STORAGE_KEYS.musicEnabled,
  LOCAL_STORAGE_KEYS.hapticsEnabled,
  LOCAL_STORAGE_KEYS.highContrast,
  LOCAL_STORAGE_KEYS.reducedMotion,
]);

const colors = new Set<CompatibilityStorageKey>([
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

function normalizedPreference(key: CompatibilityStorageKey, raw: string) {
  if (booleanPreferences.has(key)) {
    if (raw === "on") return true;
    if (raw === "off") return false;
  } else if (
    key === LOCAL_STORAGE_KEYS.investmentGuidedPrompts ||
    key === LOCAL_STORAGE_KEYS.investmentGuidedIntroSeen ||
    key === LOCAL_STORAGE_KEYS.transportGuidedTutorial ||
    key === LOCAL_STORAGE_KEYS.transportGuidedTutorialSeen
  ) {
    if (raw === "true") return true;
    if (raw === "false") return false;
  } else if (
    key === LOCAL_STORAGE_KEYS.soundVolume ||
    key === LOCAL_STORAGE_KEYS.musicVolume
  ) {
    const value = Number(raw);
    if (Number.isFinite(value) && value >= 0 && value <= 1) return value;
  } else if (colors.has(key)) {
    if (/^#[0-9a-f]{6}$/i.test(raw)) return raw.toLowerCase();
  } else if (key === LOCAL_STORAGE_KEYS.musicCategory) {
    if (musicCategories.has(raw)) return raw;
  } else if (key === LOCAL_STORAGE_KEYS.aiAnimationSpeed) {
    if (raw === "1" || raw === "2" || raw === "4") return Number(raw);
    if (raw === "instant") return raw;
  }
  throw new Error(`Cannot import invalid preference ${key}`);
}

function signatureFor(values: string[]) {
  // A deterministic change detector, not a security boundary. Raw source values
  // remain in localStorage and are intentionally not duplicated in the marker.
  let hash = 0x811c9dc5;
  for (const value of values.join("\u001f")) {
    hash ^= value.charCodeAt(0);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

export function createCompatibilityImportPlan(
  storage: StorageReader,
): CompatibilityImportPlan {
  const signatureValues: string[] = [];
  const preferences: ImportedPreference[] = [];

  for (const definition of COMPATIBILITY_STORAGE_DEFINITIONS) {
    if (definition.futureMigration !== "import") continue;
    const raw = storage.getItem(definition.key);
    signatureValues.push(`${definition.key}=${raw ?? "<missing>"}`);
    if (raw === null || definition.key === LOCAL_STORAGE_KEYS.localProfiles) continue;
    if (definition.kind !== "preference") {
      throw new Error(`Unsupported compatibility import value ${definition.key}`);
    }
    preferences.push({ key: definition.key, value: normalizedPreference(definition.key, raw) });
  }

  const profileRaw = storage.getItem(LOCAL_STORAGE_KEYS.localProfiles);
  const profileResult = readLocalProfiles(profileRaw);
  if (profileResult.status === "recovery-required") {
    throw new Error("Local profiles require recovery before SQLite import");
  }

  return {
    signature: signatureFor(signatureValues),
    profiles: profileResult.status === "ready" ? profileResult.state.profiles : [],
    activeProfileId: profileResult.status === "ready" ? profileResult.state.activeProfileId : null,
    preferences,
  };
}

function completedSignature(result: unknown) {
  const rows = (result as { values?: unknown[] } | undefined)?.values;
  const row = Array.isArray(rows) ? rows[0] as { status?: unknown; details_json?: unknown } | undefined : undefined;
  if (row?.status !== "completed" || typeof row.details_json !== "string") return null;
  try {
    const details = JSON.parse(row.details_json) as { signature?: unknown };
    return typeof details.signature === "string" ? details.signature : null;
  } catch {
    return null;
  }
}

export async function applyCompatibilityImport(
  connection: Pick<ManagedDatabaseConnection, "query" | "executeTransaction">,
  plan: CompatibilityImportPlan,
  now: string,
  options: { force?: boolean; pruneUnreferencedProfiles?: boolean } = {},
): Promise<CompatibilityImportResult> {
  if (!options.force) {
    const marker = await connection.query(
      "SELECT status, details_json FROM migration_markers WHERE source = ?",
      [COMPATIBILITY_IMPORT_SOURCE],
    );
    if (completedSignature(marker) === plan.signature) {
      return {
        status: "unchanged",
        profileCount: plan.profiles.length,
        preferenceCount: plan.preferences.length,
      };
    }
  }

  const tasks: Array<{ statement: string; values?: unknown[] }> = [];
  if (options.force) {
    const preferenceKeys = COMPATIBILITY_STORAGE_DEFINITIONS
      .filter(({ kind, futureMigration }) => kind === "preference" && futureMigration === "import")
      .map(({ key }) => key);
    tasks.push({
      statement: `DELETE FROM preferences
        WHERE owner_id = ? AND preference_key IN (${preferenceKeys.map(() => "?").join(", ")})`,
      values: [DEVICE_PREFERENCE_OWNER, ...preferenceKeys],
    });
    if (options.pruneUnreferencedProfiles && plan.profiles.length > 0) {
      tasks.push({
        statement: `DELETE FROM local_profiles
          WHERE id NOT IN (${plan.profiles.map(() => "?").join(", ")})
            AND NOT EXISTS (SELECT 1 FROM game_saves WHERE profile_id = local_profiles.id)
            AND NOT EXISTS (SELECT 1 FROM statistics WHERE profile_id = local_profiles.id)`,
        values: plan.profiles.map(({ id }) => id),
      });
    }
  }
  for (const profile of plan.profiles) {
    tasks.push({
      statement: `INSERT INTO local_profiles (id, display_name, created_at, updated_at)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          display_name = excluded.display_name,
          created_at = excluded.created_at,
          updated_at = excluded.updated_at`,
      values: [profile.id, profile.displayName, profile.createdAt, profile.updatedAt],
    });
    tasks.push({
      statement: `INSERT INTO local_profile_identities (profile_id, avatar_id, avatar_background)
        VALUES (?, ?, ?)
        ON CONFLICT(profile_id) DO UPDATE SET
          avatar_id = excluded.avatar_id,
          avatar_background = excluded.avatar_background`,
      values: [profile.id, profile.avatarId, profile.avatarBackground],
    });
  }
  for (const preference of plan.preferences) {
    tasks.push({
      statement: `INSERT INTO preferences (owner_id, preference_key, value_json, updated_at)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(owner_id, preference_key) DO UPDATE SET
          value_json = excluded.value_json,
          updated_at = excluded.updated_at`,
      values: [DEVICE_PREFERENCE_OWNER, preference.key, JSON.stringify(preference.value), now],
    });
  }
  if (plan.activeProfileId) {
    tasks.push({
      statement: `INSERT INTO preferences (owner_id, preference_key, value_json, updated_at)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(owner_id, preference_key) DO UPDATE SET
          value_json = excluded.value_json,
          updated_at = excluded.updated_at`,
      values: [
        DEVICE_PREFERENCE_OWNER,
        ACTIVE_LOCAL_PROFILE_PREFERENCE,
        JSON.stringify(plan.activeProfileId),
        now,
      ],
    });
  }

  const details = JSON.stringify({
    signature: plan.signature,
    profileCount: plan.profiles.length,
    preferenceCount: plan.preferences.length,
  });
  tasks.push({
    statement: `INSERT INTO migration_markers
      (source, source_version, status, details_json, updated_at)
      VALUES (?, ?, 'completed', ?, ?)
      ON CONFLICT(source) DO UPDATE SET
        source_version = excluded.source_version,
        status = excluded.status,
        details_json = excluded.details_json,
        updated_at = excluded.updated_at`,
    values: [COMPATIBILITY_IMPORT_SOURCE, COMPATIBILITY_IMPORT_VERSION, details, now],
  });

  await connection.executeTransaction(tasks, true);
  return {
    status: "imported",
    profileCount: plan.profiles.length,
    preferenceCount: plan.preferences.length,
  };
}
