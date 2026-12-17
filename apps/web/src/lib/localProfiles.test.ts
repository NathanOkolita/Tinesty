import assert from "node:assert/strict";
import test from "node:test";
import { addLocalProfile, createGeneratedLocalProfile, createLocalProfile, createLocalProfilesState, defaultSeatNamesForActiveProfile, LOCAL_GUEST, readLocalProfiles, removeLocalProfile, selectLocalProfile, updateLocalProfileIdentity } from "./localProfiles.ts";

const NOW = "2026-12-10T12:00:00.000Z";
const oliver = { displayName: "Oliver Twist", avatarId: "victorian_male_01", avatarBackground: "violet" as const };
const pip = { displayName: "Pip", avatarId: "victorian_male_01", avatarBackground: "teal" as const };

test("creates generated local profiles without caller-supplied names", () => {
  const profile = createGeneratedLocalProfile(["Nathaniel Winkle"], "profile-2", NOW, () => 0);
  assert.notEqual(profile.displayName, "Nathaniel Winkle");
});

test("fresh game seats put the active profile first without duplicating it", () => {
  assert.deepEqual(defaultSeatNamesForActiveProfile(["Oliver Twist", "Pip", "Nancy"], "Nancy"), ["Nancy", "Pip", "Oliver Twist"]);
  assert.deepEqual(defaultSeatNamesForActiveProfile([], "Pip"), []);
});

test("creates, edits, and selects Dickens profiles", () => {
  const first = createLocalProfile(oliver, "profile-1", NOW);
  const second = createLocalProfile(pip, "profile-2", NOW);
  const state = addLocalProfile(createLocalProfilesState(first), second);
  const changed = updateLocalProfileIdentity(state, "profile-1", { ...oliver, avatarId: "victorian_female_04", avatarBackground: "rose" }, "2026-12-10T13:00:00.000Z");
  assert.equal(changed.profiles[0]?.avatarId, "victorian_female_04");
  assert.equal(selectLocalProfile(changed, "profile-1").activeProfileId, "profile-1");
});

test("names are unique but portraits may repeat", () => {
  const state = addLocalProfile(createLocalProfilesState(createLocalProfile(oliver, "one", NOW)), createLocalProfile(pip, "two", NOW));
  assert.equal(state.profiles[0]?.avatarId, state.profiles[1]?.avatarId);
  assert.throws(() => updateLocalProfileIdentity(state, "two", oliver, NOW), /already used/);
});

test("guest identity is transient and absent from persisted profile state", () => {
  const state = createLocalProfilesState(createLocalProfile(oliver, "profile-1", NOW));
  assert.equal(LOCAL_GUEST.transient, true);
  assert.equal(state.profiles.some(({ id }) => id === LOCAL_GUEST.id), false);
});

test("version one profiles require the approved identity reset", () => {
  const raw = JSON.stringify({ version: 1, activeProfileId: "old", profiles: [] });
  assert.deepEqual(readLocalProfiles(raw), { status: "reset-required", raw });
});

test("malformed profile data is retained for recovery", () => {
  const raw = "{broken-json";
  assert.deepEqual(readLocalProfiles(raw), { status: "recovery-required", raw });
});

test("valid versioned profile data round-trips and removal keeps one player", () => {
  const first = createLocalProfile(oliver, "profile-1", NOW);
  const second = createLocalProfile(pip, "profile-2", NOW);
  const state = addLocalProfile(createLocalProfilesState(first), second);
  assert.deepEqual(readLocalProfiles(JSON.stringify(state)), { status: "ready", state });
  const removed = removeLocalProfile(state, "profile-2");
  assert.equal(removed.activeProfileId, "profile-1");
  assert.throws(() => removeLocalProfile(removed, "profile-1"), /at least one/);
});
