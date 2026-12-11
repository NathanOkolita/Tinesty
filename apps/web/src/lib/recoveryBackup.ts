import {
  COMPATIBILITY_STORAGE_DEFINITIONS,
  type CompatibilityStorageKey,
  type StorageReader,
} from "./storageCompatibility.ts";

export const RECOVERY_BACKUP_FORMAT = "tinesty-preferences-and-profiles" as const;
export const RECOVERY_BACKUP_VERSION = 1 as const;

export type RecoveryBackup = {
  format: typeof RECOVERY_BACKUP_FORMAT;
  version: typeof RECOVERY_BACKUP_VERSION;
  createdAt: string;
  values: Partial<Record<CompatibilityStorageKey, string>>;
};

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

export function recoveryBackupFilename(now: Date = new Date()) {
  return `tinesty-preferences-${now.toISOString().slice(0, 10)}.json`;
}
