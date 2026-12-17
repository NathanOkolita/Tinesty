import assert from "node:assert/strict";
import test from "node:test";
import {
  InvalidOnlineSessionTransitionError,
  onlinePlatformModeForSession,
  transitionOnlineSession,
  type OnlineSessionState,
} from "./onlineSession.ts";

const account = {
  playerId: "player-1",
  displayName: "Oliver Twist",
  avatarId: "victorian_male_01",
  avatarBackground: "violet",
  friendCode: "7K4M-2P9Q",
};
const accessExpiresAt = "2026-12-12T12:00:00.000Z";

test("session lifecycle restores, refreshes, requires reauth, and signs out", () => {
  let state: OnlineSessionState = { status: "unavailable", reason: "notConfigured" };
  state = transitionOnlineSession(state, { type: "CONFIGURED" });
  assert.deepEqual(state, { status: "signedOut", reason: "notStarted" });
  state = transitionOnlineSession(state, { type: "RESTORE_STARTED" });
  state = transitionOnlineSession(state, { type: "SESSION_ESTABLISHED", account, accessExpiresAt });
  assert.equal(onlinePlatformModeForSession(state), "signedIn");
  state = transitionOnlineSession(state, { type: "REFRESH_STARTED" });
  state = transitionOnlineSession(state, { type: "SESSION_ESTABLISHED", account, accessExpiresAt });
  state = transitionOnlineSession(state, { type: "REAUTH_REQUIRED", operation: "linkIdentity" });
  state = transitionOnlineSession(state, { type: "REAUTH_FINISHED" });
  state = transitionOnlineSession(state, { type: "SIGN_OUT_STARTED" });
  state = transitionOnlineSession(state, { type: "SIGNED_OUT" });
  assert.deepEqual(state, { status: "signedOut", reason: "userSignedOut" });
});

test("session rejection distinguishes expired, revoked, and corrupt credentials", () => {
  for (const reason of ["credentialExpired", "credentialRevoked", "credentialInvalid"] as const) {
    const state = transitionOnlineSession(
      { status: "restoring" },
      { type: "SESSION_REJECTED", reason },
    );
    assert.deepEqual(state, { status: "signedOut", reason });
  }
});

test("recoverable refresh failure retains only safe account state", () => {
  const refreshing: OnlineSessionState = { status: "refreshing", account, accessExpiresAt };
  const failed = transitionOnlineSession(refreshing, {
    type: "FAILED",
    phase: "refresh",
    recoverable: true,
  });
  assert.equal(failed.status, "error");
  assert.equal(onlinePlatformModeForSession(failed), "signedIn");
  const serialized = JSON.stringify(failed);
  assert.equal(serialized.includes("Token"), false);
  assert.equal(serialized.includes("assertion"), false);
});

test("invalid transitions fail explicitly instead of inventing state", () => {
  assert.throws(
    () => transitionOnlineSession(
      { status: "signedOut", reason: "noCredential" },
      { type: "REFRESH_STARTED" },
    ),
    InvalidOnlineSessionTransitionError,
  );
  assert.throws(
    () => transitionOnlineSession(
      { status: "unavailable", reason: "notConfigured" },
      { type: "SIGNED_OUT" },
    ),
    InvalidOnlineSessionTransitionError,
  );
});

test("unavailable and in-progress states map to honest platform modes", () => {
  assert.equal(onlinePlatformModeForSession({ status: "unavailable", reason: "notConfigured" }), "unavailable");
  assert.equal(onlinePlatformModeForSession({ status: "authenticating", provider: "google" }), "signedOut");
  assert.equal(onlinePlatformModeForSession({ status: "signingOut", account, accessExpiresAt }), "signedIn");
});
