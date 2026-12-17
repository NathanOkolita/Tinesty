import { Capacitor } from "@capacitor/core";
import { ACTIVE_LOCAL_PROFILE_PREFERENCE, DEVICE_PREFERENCE_OWNER } from "./compatibilityImport.ts";
import type { LocalProfile } from "./localProfiles.ts";
import { SUPPORTED_PREFERENCE_KEYS } from "./preferenceRepository.ts";
import { withTinestyDatabase } from "./nativeDatabase.ts";

export const LOCAL_RETENTION_OPTIONS = [30, 90, 180, 365, "unlimited"] as const;
export type LocalRetention = (typeof LOCAL_RETENTION_OPTIONS)[number];
export const DEFAULT_LOCAL_RETENTION: LocalRetention = 365;

export const PRUNE_EXPIRED_GAMES_SQL =
  "DELETE FROM game_saves WHERE status IN ('completed', 'abandoned') AND updated_at < ?";
export const RESET_COMPLETED_GAMES_SQL =
  "DELETE FROM game_saves WHERE status IN ('completed', 'abandoned')";
export const RESET_UNPROTECTED_PROFILES_SQL = `DELETE FROM local_profiles
  WHERE NOT EXISTS (
    SELECT 1 FROM game_saves
    WHERE profile_id = local_profiles.id AND status = 'active'
  )
  AND NOT EXISTS (
    SELECT 1 FROM statistics WHERE profile_id = local_profiles.id
  )`;

export function parseLocalRetention(raw: string | null): LocalRetention {
  if (raw === "unlimited") return raw;
  const value = Number(raw);
  return LOCAL_RETENTION_OPTIONS.includes(value as LocalRetention)
    ? value as LocalRetention
    : DEFAULT_LOCAL_RETENTION;
}

export function retentionCutoff(policy: LocalRetention, now: Date): string | null {
  if (policy === "unlimited") return null;
  return new Date(now.getTime() - policy * 24 * 60 * 60 * 1000).toISOString();
}

export async function pruneExpiredCompletedGames(
  policy: LocalRetention,
  now: Date = new Date(),
) {
  if (!Capacitor.isNativePlatform()) return false;
  const cutoff = retentionCutoff(policy, now);
  if (!cutoff) return true;
  await withTinestyDatabase((connection) => connection.run(
    PRUNE_EXPIRED_GAMES_SQL,
    [cutoff],
    true,
  ));
  return true;
}

export async function resetCompletedGames() {
  if (!Capacitor.isNativePlatform()) return false;
  await withTinestyDatabase((connection) => connection.run(
    RESET_COMPLETED_GAMES_SQL,
    [],
    true,
  ));
  return true;
}

export async function resetLifetimeStatistics() {
  if (!Capacitor.isNativePlatform()) return false;
  await withTinestyDatabase((connection) => connection.run("DELETE FROM statistics", [], true));
  return true;
}

export async function resetSupportedPreferences() {
  if (!Capacitor.isNativePlatform()) return false;
  await withTinestyDatabase((connection) => connection.run(
    `DELETE FROM preferences WHERE owner_id = ? AND preference_key IN (${SUPPORTED_PREFERENCE_KEYS.map(() => "?").join(", ")})`,
    [DEVICE_PREFERENCE_OWNER, ...SUPPORTED_PREFERENCE_KEYS],
    true,
  ));
  return true;
}

export async function resetUnprotectedLocalProfiles(profile: LocalProfile) {
  if (!Capacitor.isNativePlatform()) return false;
  const now = new Date().toISOString();
  await withTinestyDatabase((connection) => connection.executeTransaction([
    {
      statement: RESET_UNPROTECTED_PROFILES_SQL,
    },
    {
      statement: `INSERT INTO local_profiles (id, display_name, created_at, updated_at)
        VALUES (?, ?, ?, ?)`,
      values: [profile.id, profile.displayName, profile.createdAt, profile.updatedAt],
    },
    {
      statement: `INSERT INTO local_profile_identities (profile_id, avatar_id, avatar_background)
        VALUES (?, ?, ?)`,
      values: [profile.id, profile.avatarId, profile.avatarBackground],
    },
    {
      statement: `INSERT INTO preferences (owner_id, preference_key, value_json, updated_at)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(owner_id, preference_key) DO UPDATE SET
          value_json = excluded.value_json,
          updated_at = excluded.updated_at`,
      values: [DEVICE_PREFERENCE_OWNER, ACTIVE_LOCAL_PROFILE_PREFERENCE, JSON.stringify(profile.id), now],
    },
  ], true));
  return true;
}
