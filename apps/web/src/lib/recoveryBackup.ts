import {
  COMPATIBILITY_STORAGE_DEFINITIONS,
  LOCAL_STORAGE_KEYS,
  type CompatibilityStorageKey,
  type StorageReader,
} from "./storageCompatibility.ts";
import type { LocalProfilesState } from "./localProfiles.ts";

export const RECOVERY_BACKUP_FORMAT = "tinesty-preferences-and-profiles" as const;
export const RECOVERY_BACKUP_VERSION = 1 as const;

export type RecoveryBackup = {
  format: typeof RECOVERY_BACKUP_FORMAT;
  version: typeof RECOVERY_BACKUP_VERSION;
  createdAt: string;
  values: Partial<Record<CompatibilityStorageKey, string>>;
};

type StorageWriter = Pick<Storage, "removeItem" | "setItem">;

const backupKeys = new Set<string>(
  COMPATIBILITY_STORAGE_DEFINITIONS
    .filter(({ includeInManualBackup, futureMigration }) => includeInManualBackup && futureMigration === "import")
    .map(({ key }) => key),
);

export function createRecoveryBackup(
  storage: StorageReader,
  now: Date = new Date(),
): RecoveryBackup {
  const values: Partial<Record<CompatibilityStorageKey, string>> = {};
  for (const definition of COMPATIBILITY_STORAGE_DEFINITIONS) {
    if (!definition.includeInManualBackup || definition.futureMigration !== "import") continue;
    const value = storage.getItem(definition.key);
    if (value !== null) values[definition.key] = value;
  }
  return {
    format: RECOVERY_BACKUP_FORMAT,
    version: RECOVERY_BACKUP_VERSION,
    createdAt: now.toISOString(),
    values,
  };
}

export function serializeRecoveryBackup(backup: RecoveryBackup) {
  return `${JSON.stringify(backup, null, 2)}\n`;
}

export function recoveryBackupStorage(backup: RecoveryBackup): StorageReader {
  return { getItem: (key) => backup.values[key as CompatibilityStorageKey] ?? null };
}

export function parseRecoveryBackup(raw: string): RecoveryBackup {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("The selected recovery file is not valid JSON.");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("The selected recovery file has an invalid structure.");
  }
  const candidate = parsed as Partial<RecoveryBackup>;
  if (candidate.format !== RECOVERY_BACKUP_FORMAT || candidate.version !== RECOVERY_BACKUP_VERSION) {
    throw new Error("The selected recovery file format or version is not supported.");
  }
  if (typeof candidate.createdAt !== "string" || Number.isNaN(Date.parse(candidate.createdAt))) {
    throw new Error("The selected recovery file has an invalid creation date.");
  }
  if (!candidate.values || typeof candidate.values !== "object" || Array.isArray(candidate.values)) {
    throw new Error("The selected recovery file does not contain preferences and local players.");
  }
  const values: Partial<Record<CompatibilityStorageKey, string>> = {};
  for (const [key, value] of Object.entries(candidate.values)) {
    if (!backupKeys.has(key) || typeof value !== "string") {
      throw new Error(`The selected recovery file contains unsupported data: ${key}.`);
    }
    values[key as CompatibilityStorageKey] = value;
  }
  return {
    format: RECOVERY_BACKUP_FORMAT,
    version: RECOVERY_BACKUP_VERSION,
    createdAt: candidate.createdAt,
    values,
  };
}

export function replaceRecoveryMirror(
  storage: StorageWriter,
  profiles: LocalProfilesState,
  preferences: Partial<Record<CompatibilityStorageKey, string>>,
) {
  for (const key of backupKeys) storage.removeItem(key);
  storage.setItem(LOCAL_STORAGE_KEYS.localProfiles, JSON.stringify(profiles));
  for (const [key, value] of Object.entries(preferences)) {
    if (backupKeys.has(key) && typeof value === "string") storage.setItem(key, value);
  }
}

export function clearPreferenceMirror(storage: Pick<Storage, "removeItem">) {
  for (const { key, kind, futureMigration } of COMPATIBILITY_STORAGE_DEFINITIONS) {
    if (kind === "preference" && futureMigration === "import") storage.removeItem(key);
  }
}

export function recoveryBackupFilename(now: Date = new Date()) {
  return `tinesty-preferences-${now.toISOString().slice(0, 10)}.json`;
}
