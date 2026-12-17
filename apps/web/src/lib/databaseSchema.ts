export const TINESTY_DATABASE_NAME = "tinesty";
export const TINESTY_DATABASE_VERSION = 2;
export const TINESTY_CONNECTION_PRAGMAS = "PRAGMA foreign_keys = ON;";

export const TINESTY_SCHEMA_V1 = `
CREATE TABLE IF NOT EXISTS local_profiles (
  id TEXT PRIMARY KEY NOT NULL,
  display_name TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS preferences (
  owner_id TEXT NOT NULL,
  preference_key TEXT NOT NULL,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (owner_id, preference_key)
);

CREATE TABLE IF NOT EXISTS game_saves (
  id TEXT PRIMARY KEY NOT NULL,
  game_id TEXT NOT NULL,
  profile_id TEXT,
  rules_version TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active', 'completed', 'abandoned')),
  state_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (profile_id) REFERENCES local_profiles(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS game_saves_game_status_updated
  ON game_saves (game_id, status, updated_at DESC);

CREATE TABLE IF NOT EXISTS game_save_metadata (
  save_id TEXT PRIMARY KEY NOT NULL,
  progress_label TEXT NOT NULL,
  FOREIGN KEY (save_id) REFERENCES game_saves(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS statistics (
  profile_id TEXT NOT NULL,
  game_id TEXT NOT NULL,
  metric_key TEXT NOT NULL,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (profile_id, game_id, metric_key),
  FOREIGN KEY (profile_id) REFERENCES local_profiles(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS migration_markers (
  source TEXT PRIMARY KEY NOT NULL,
  source_version INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'completed', 'failed')),
  details_json TEXT,
  updated_at TEXT NOT NULL
);

PRAGMA user_version = 1;
`;

export const TINESTY_SCHEMA_V2 = `
CREATE TABLE IF NOT EXISTS local_profile_identities (
  profile_id TEXT PRIMARY KEY NOT NULL,
  avatar_id TEXT NOT NULL,
  avatar_background TEXT NOT NULL,
  FOREIGN KEY (profile_id) REFERENCES local_profiles(id) ON DELETE CASCADE
);

DELETE FROM game_save_metadata;
DELETE FROM game_saves;
DELETE FROM statistics;
DELETE FROM local_profiles;

INSERT OR REPLACE INTO migration_markers
  (source, source_version, status, details_json, updated_at)
VALUES
  ('dickens-player-identities', 2, 'completed', '{"legacyProfilesRetired":true}', CURRENT_TIMESTAMP);

PRAGMA user_version = 2;
`;
