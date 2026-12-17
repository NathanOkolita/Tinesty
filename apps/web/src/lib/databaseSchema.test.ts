import assert from "node:assert/strict";
import test from "node:test";
import { TINESTY_CONNECTION_PRAGMAS, TINESTY_DATABASE_VERSION, TINESTY_SCHEMA_V1, TINESTY_SCHEMA_V2 } from "./databaseSchema.ts";

test("foundation schema contains the approved new-data stores", () => {
  for (const table of [
    "local_profiles",
    "preferences",
    "game_saves",
    "game_save_metadata",
    "statistics",
    "migration_markers",
  ]) {
    assert.match(TINESTY_SCHEMA_V1, new RegExp(`CREATE TABLE IF NOT EXISTS ${table}`));
  }
  assert.match(TINESTY_SCHEMA_V2, new RegExp(`PRAGMA user_version = ${TINESTY_DATABASE_VERSION}`));
  assert.match(TINESTY_CONNECTION_PRAGMAS, /PRAGMA foreign_keys = ON/);
});

test("version two adds explicit Dickens portrait identity and retires incompatible saves", () => {
  assert.match(TINESTY_SCHEMA_V2, /CREATE TABLE IF NOT EXISTS local_profile_identities/);
  assert.match(TINESTY_SCHEMA_V2, /avatar_id TEXT NOT NULL/);
  assert.match(TINESTY_SCHEMA_V2, /avatar_background TEXT NOT NULL/);
  assert.match(TINESTY_SCHEMA_V2, /DELETE FROM game_saves/);
  assert.match(TINESTY_SCHEMA_V2, /dickens-player-identities/);
  assert.match(TINESTY_SCHEMA_V2, /INSERT OR REPLACE INTO migration_markers/);
  assert.doesNotMatch(TINESTY_SCHEMA_V2, /ON CONFLICT/);
  assert.doesNotMatch(TINESTY_SCHEMA_V2, /DELETE FROM preferences/);
});

test("version two leaves the active-profile pointer for the first generated profile write to replace", () => {
  assert.match(TINESTY_SCHEMA_V2, /DELETE FROM local_profiles/);
  assert.doesNotMatch(TINESTY_SCHEMA_V2, /active-local-profile-id/);
});

test("foundation schema does not contain legacy game-specific tables", () => {
  assert.doesNotMatch(TINESTY_SCHEMA_V1, /word_slide_stats|investment_dynasty_save|high_roller_save/i);
});

test("saved-game list metadata is separate from private state", () => {
  assert.match(TINESTY_SCHEMA_V1, /CREATE TABLE IF NOT EXISTS game_save_metadata/);
  assert.match(TINESTY_SCHEMA_V1, /progress_label TEXT NOT NULL/);
  assert.doesNotMatch(TINESTY_SCHEMA_V1, /game_save_metadata[\s\S]*state_json[\s\S]*CREATE TABLE IF NOT EXISTS statistics/);
});
