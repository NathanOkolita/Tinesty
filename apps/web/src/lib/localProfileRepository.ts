import { Capacitor } from "@capacitor/core";
import {
  ACTIVE_LOCAL_PROFILE_PREFERENCE,
  DEVICE_PREFERENCE_OWNER,
} from "./compatibilityImport.ts";
import { LOCAL_PROFILES_VERSION, readLocalProfiles, type LocalProfilesState } from "./localProfiles.ts";
import { withTinestyDatabase } from "./nativeDatabase.ts";

type ProfileRow = {
  id?: unknown;
  display_name?: unknown;
  created_at?: unknown;
  updated_at?: unknown;
  avatar_id?: unknown;
  avatar_background?: unknown;
};

type PreferenceRow = { value_json?: unknown };

function rowsFrom(result: unknown) {
  const values = (result as { values?: unknown[] } | undefined)?.values;
  return Array.isArray(values) ? values : [];
}

export function localProfilesFromDatabaseRows(
  profileRows: unknown[],
  activeRows: unknown[],
): LocalProfilesState | null {
  if (profileRows.length === 0) return null;
  const activeRaw = (activeRows[0] as PreferenceRow | undefined)?.value_json;
  if (typeof activeRaw !== "string") {
    throw new Error("The active local player is missing from SQLite");
  }
  let activeProfileId: unknown;
  try {
    activeProfileId = JSON.parse(activeRaw);
  } catch {
    throw new Error("The active local player in SQLite is invalid");
  }
  const profiles = profileRows.map((value) => {
    const row = value as ProfileRow;
    return {
      id: row.id,
      displayName: row.display_name,
      avatarId: row.avatar_id,
      avatarBackground: row.avatar_background,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  });
  const parsed = readLocalProfiles(JSON.stringify({
    version: LOCAL_PROFILES_VERSION,
    activeProfileId,
    profiles,
  }));
  if (parsed.status !== "ready") {
    throw new Error("Local-player data in SQLite requires recovery");
  }
  return parsed.state;
}

export async function readNativeLocalProfiles() {
  if (!Capacitor.isNativePlatform()) return null;
  return withTinestyDatabase(async (connection) => {
    const profiles = await connection.query(
      `SELECT p.id, p.display_name, p.created_at, p.updated_at,
              i.avatar_id, i.avatar_background
       FROM local_profiles p
       JOIN local_profile_identities i ON i.profile_id = p.id
       ORDER BY p.created_at, p.id`,
    );
    const active = await connection.query(
      `SELECT value_json FROM preferences
       WHERE owner_id = ? AND preference_key = ?`,
      [DEVICE_PREFERENCE_OWNER, ACTIVE_LOCAL_PROFILE_PREFERENCE],
    );
    return localProfilesFromDatabaseRows(rowsFrom(profiles), rowsFrom(active));
  });
}

export async function writeNativeLocalProfiles(state: LocalProfilesState) {
  if (!Capacitor.isNativePlatform()) return false;
  await withTinestyDatabase(async (connection) => {
    const tasks = state.profiles.map((profile) => ({
      statement: `INSERT INTO local_profiles (id, display_name, created_at, updated_at)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          display_name = excluded.display_name,
          created_at = excluded.created_at,
          updated_at = excluded.updated_at`,
      values: [profile.id, profile.displayName, profile.createdAt, profile.updatedAt],
    }));
    tasks.push(...state.profiles.map((profile) => ({
      statement: `INSERT INTO local_profile_identities (profile_id, avatar_id, avatar_background)
        VALUES (?, ?, ?)
        ON CONFLICT(profile_id) DO UPDATE SET
          avatar_id = excluded.avatar_id,
          avatar_background = excluded.avatar_background`,
      values: [profile.id, profile.avatarId, profile.avatarBackground],
    })));
    tasks.push({
      statement: `INSERT INTO preferences (owner_id, preference_key, value_json, updated_at)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(owner_id, preference_key) DO UPDATE SET
          value_json = excluded.value_json,
          updated_at = excluded.updated_at`,
      values: [
        DEVICE_PREFERENCE_OWNER,
        ACTIVE_LOCAL_PROFILE_PREFERENCE,
        JSON.stringify(state.activeProfileId),
        new Date().toISOString(),
      ],
    });
    await connection.executeTransaction(tasks, true);
  });
  return true;
}

export async function deleteNativeLocalProfile(profileId: string, next: LocalProfilesState) {
  if (!Capacitor.isNativePlatform()) return false;
  await withTinestyDatabase(async (connection) => {
    await connection.executeTransaction([
      { statement: "DELETE FROM game_saves WHERE profile_id = ?", values: [profileId] },
      { statement: "DELETE FROM statistics WHERE profile_id = ?", values: [profileId] },
      { statement: "DELETE FROM local_profiles WHERE id = ?", values: [profileId] },
      {
        statement: `INSERT INTO preferences (owner_id, preference_key, value_json, updated_at)
          VALUES (?, ?, ?, ?)
          ON CONFLICT(owner_id, preference_key) DO UPDATE SET
            value_json = excluded.value_json,
            updated_at = excluded.updated_at`,
        values: [
          DEVICE_PREFERENCE_OWNER,
          ACTIVE_LOCAL_PROFILE_PREFERENCE,
          JSON.stringify(next.activeProfileId),
          new Date().toISOString(),
        ],
      },
    ], true);
  });
  return true;
}
