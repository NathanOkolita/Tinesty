import assert from "node:assert/strict";
import test from "node:test";
import { localProfilesFromDatabaseRows } from "./localProfileRepository.ts";

const profile = {
  id: "player-1",
  display_name: "Oliver Twist",
  avatar_id: "victorian_male_01",
  avatar_background: "violet",
  created_at: "2026-12-10T01:00:00.000Z",
  updated_at: "2026-12-10T01:00:00.000Z",
};

test("SQLite profile rows become a validated local profile state", () => {
  const state = localProfilesFromDatabaseRows(
    [profile],
    [{ value_json: JSON.stringify("player-1") }],
  );
  assert.deepEqual(state, {
    version: 2,
    activeProfileId: "player-1",
    profiles: [{
      id: "player-1",
      displayName: "Oliver Twist",
      avatarId: "victorian_male_01",
      avatarBackground: "violet",
      createdAt: "2026-12-10T01:00:00.000Z",
      updatedAt: "2026-12-10T01:00:00.000Z",
    }],
  });
});

test("empty SQLite profile rows represent an uninitialized repository", () => {
  assert.equal(localProfilesFromDatabaseRows([], []), null);
});

test("invalid active profile or profile rows require recovery", () => {
  assert.throws(
    () => localProfilesFromDatabaseRows([profile], [{ value_json: JSON.stringify("missing") }]),
    /requires recovery/,
  );
  assert.throws(
    () => localProfilesFromDatabaseRows([profile], [{ value_json: "not-json" }]),
    /invalid/,
  );
});
