import assert from "node:assert/strict";
import test from "node:test";
import {
  addLocalProfile,
  createGeneratedLocalProfile,
  createLocalProfile,
  createLocalProfilesState,
  LOCAL_GUEST,
  readLocalProfiles,
  selectLocalProfile,
} from "./localProfiles.ts";

const NOW = "2026-12-10T12:00:00.000Z";

test("creates generated local profiles without caller-supplied names", () => {
  const profile = createGeneratedLocalProfile(["Badger"], "profile-2", NOW, () => 0);
  assert.equal(profile.displayName, "Bear");
});

test("creates and selects named local profiles", () => {
  const first = createLocalProfile("  Mountain   Fox  ", "profile-1", NOW);
  const second = createLocalProfile("River Owl", "profile-2", NOW);
  const state = addLocalProfile(createLocalProfilesState(first), second);
  assert.equal(state.activeProfileId, "profile-2");
  assert.equal(state.profiles[0]?.displayName, "Mountain Fox");
  assert.equal(selectLocalProfile(state, "profile-1").activeProfileId, "profile-1");
});

test("guest identity is transient and absent from persisted profile state", () => {
  const profile = createLocalProfile("Player 1", "profile-1", NOW);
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
    createLocalProfile("Player 1", "profile-1", NOW),
  );
  assert.deepEqual(readLocalProfiles(JSON.stringify(state)), {
    status: "ready",
    state,
  });
});
