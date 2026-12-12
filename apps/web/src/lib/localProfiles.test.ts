import assert from "node:assert/strict";
import test from "node:test";
import {
  addLocalProfile,
  createGeneratedLocalProfile,
  createLocalProfile,
  createLocalProfilesState,
  LOCAL_GUEST,
  readLocalProfiles,
  removeLocalProfile,
  renameLocalProfile,
  selectLocalProfile,
  setLocalProfileAvatar,
} from "./localProfiles.ts";

const NOW = "2026-12-10T12:00:00.000Z";

test("creates generated local profiles without caller-supplied names", () => {
  const profile = createGeneratedLocalProfile(["Brave Badger"], "profile-2", NOW, () => 0);
  assert.equal(profile.displayName, "Brave Bear");
});

test("creates and selects named local profiles", () => {
  const first = createLocalProfile("  Brave   Fox  ", "profile-1", NOW);
  const second = createLocalProfile("Calm Owl", "profile-2", NOW);
  const state = addLocalProfile(createLocalProfilesState(first), second);
  assert.equal(state.activeProfileId, "profile-2");
  assert.equal(state.profiles[0]?.displayName, "Brave Fox");
  assert.equal(selectLocalProfile(state, "profile-1").activeProfileId, "profile-1");
});

test("guest identity is transient and absent from persisted profile state", () => {
  const profile = createLocalProfile("Brave Fox", "profile-1", NOW);
  const state = createLocalProfilesState(profile);
  assert.equal(LOCAL_GUEST.transient, true);
  assert.equal(state.profiles.some(({ id }) => id === LOCAL_GUEST.id), false);
});

test("malformed profile data is retained for recovery instead of reset", () => {
  const raw = "{broken-json";
  assert.deepEqual(readLocalProfiles(raw), {
    status: "recovery-required",
    raw,
  });
});

test("valid versioned profile data round-trips", () => {
  const state = createLocalProfilesState(
    createLocalProfile("Brave Fox", "profile-1", NOW),
  );
  assert.deepEqual(readLocalProfiles(JSON.stringify(state)), {
    status: "ready",
    state,
  });
});

test("changes generated names and avatar selections without typed input", () => {
  const state = createLocalProfilesState(createLocalProfile("Brave Fox", "profile-1", NOW));
  const renamed = renameLocalProfile(state, "profile-1", "2026-12-10T13:00:00.000Z", () => 0);
  assert.equal(renamed.profiles[0]?.displayName, "Bright Fox");
  const changed = setLocalProfileAvatar(renamed, "profile-1", "Owl", "2026-12-10T14:00:00.000Z");
  assert.equal(changed.profiles[0]?.displayName, "Bright Owl");
});

test("removes a local player and selects a retained player", () => {
  const first = createLocalProfile("Brave Fox", "profile-1", NOW);
  const second = createLocalProfile("Calm Owl", "profile-2", NOW);
  const state = addLocalProfile(createLocalProfilesState(first), second);
  const removed = removeLocalProfile(state, "profile-2");
  assert.equal(removed.activeProfileId, "profile-1");
  assert.deepEqual(removed.profiles, [first]);
  assert.throws(() => removeLocalProfile(removed, "profile-1"), /at least one/);
});

test("upgrades legacy local names to generated adjective plus animal identities", () => {
  const raw = JSON.stringify({
    version: 1,
    activeProfileId: "profile-1",
    profiles: [{ id: "profile-1", displayName: "Player 1", createdAt: NOW, updatedAt: NOW }],
  });
  const result = readLocalProfiles(raw);
  assert.equal(result.status, "ready");
  if (result.status === "ready") assert.match(result.state.profiles[0]!.displayName, /^\w+ \w+$/);
});
