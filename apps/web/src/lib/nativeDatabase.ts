import { Capacitor } from "@capacitor/core";
import type { SQLiteConnection } from "@capacitor-community/sqlite";
import { OnDemandDatabase, type ManagedDatabaseConnection } from "./databaseLifecycle.ts";
import { TINESTY_CONNECTION_PRAGMAS, TINESTY_DATABASE_NAME, TINESTY_DATABASE_VERSION, TINESTY_SCHEMA_V1, TINESTY_SCHEMA_V2 } from "./databaseSchema.ts";
import { applyCompatibilityImport, createCompatibilityImportPlan } from "./compatibilityImport.ts";
import type { StorageReader } from "./storageCompatibility.ts";

let managerPromise: Promise<SQLiteConnection> | null = null;

async function databaseManager() {
  if (!managerPromise) {
    managerPromise = import("@capacitor-community/sqlite").then(({ CapacitorSQLite, SQLiteConnection }) =>
      new SQLiteConnection(CapacitorSQLite),
    );
  }
  return managerPromise;
}

const nativeDatabase = new OnDemandDatabase(
  {
    create: async () => {
      if (!Capacitor.isNativePlatform()) {
        throw new Error("Tinesty SQLite is available only in the native Android and iOS apps");
      }
      const manager = await databaseManager();
      const existing = await manager.isConnection(TINESTY_DATABASE_NAME, false);
      return (existing.result
        ? manager.retrieveConnection(TINESTY_DATABASE_NAME, false)
        : manager.createConnection(
          TINESTY_DATABASE_NAME,
          false,
          "no-encryption",
          TINESTY_DATABASE_VERSION,
          false,
        )) as Promise<ManagedDatabaseConnection>;
    },
    release: async (connection) => {
      const manager = await databaseManager();
      try {
        await connection.close();
      } finally {
        await manager.closeConnection(TINESTY_DATABASE_NAME, false);
      }
    },
  },
  async (connection) => {
    await connection.execute(TINESTY_CONNECTION_PRAGMAS, false);
    const versionResult = await connection.query("PRAGMA user_version");
    const versionValue = (versionResult as { values?: Array<Record<string, unknown>> }).values?.[0];
    const version = Number(versionValue?.user_version ?? Object.values(versionValue ?? {})[0] ?? 0);
    if (version === 0) await connection.execute(TINESTY_SCHEMA_V1, true);
    if (version < 2) await connection.execute(TINESTY_SCHEMA_V2, true);
  },
);

export function withTinestyDatabase<T>(
  operation: (connection: ManagedDatabaseConnection) => Promise<T>,
) {
  return nativeDatabase.run(operation);
}

/** Creates/upgrades the native database, then immediately closes it. */
export async function prepareTinestyDatabase() {
  if (!Capacitor.isNativePlatform()) return;
  await withTinestyDatabase(async () => undefined);
}

export async function importCompatibilityStorage(storage: StorageReader) {
  if (!Capacitor.isNativePlatform()) return null;
  return withTinestyDatabase((connection) =>
    applyCompatibilityImport(
      connection,
      createCompatibilityImportPlan(storage),
      new Date().toISOString(),
    ),
  );
}

/**
 * Reapplies the validated rollback mirror even when its import marker has not
 * changed. This replaces tracked device preferences from the mirror (so a
 * missing mirrored preference returns to its default), upserts profiles, and
 * leaves game saves, statistics, source values, and unrelated rows untouched.
 */
export async function restoreNativeCompatibilityStorage(storage: StorageReader) {
  if (!Capacitor.isNativePlatform()) return null;
  const plan = createCompatibilityImportPlan(storage);
  return withTinestyDatabase((connection) =>
    applyCompatibilityImport(
      connection,
      plan,
      new Date().toISOString(),
      { force: true },
    ),
  );
}

/**
 * Replaces supported settings from a validated manual recovery file. Profiles
 * absent from the file are pruned only when no save/statistic row references
 * them, preserving current foundation game data.
 */
export async function importNativeRecoveryStorage(storage: StorageReader) {
  if (!Capacitor.isNativePlatform()) return null;
  const plan = createCompatibilityImportPlan(storage);
  if (plan.profiles.length === 0 || !plan.activeProfileId) {
    throw new Error("The recovery file must contain at least one valid local player.");
  }
  return withTinestyDatabase((connection) =>
    applyCompatibilityImport(
      connection,
      plan,
      new Date().toISOString(),
      { force: true, pruneUnreferencedProfiles: true },
    ),
  );
}
