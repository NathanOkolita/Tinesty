import assert from "node:assert/strict";
import test from "node:test";
import {
  resolveOnlinePlatformSnapshot,
  UNAVAILABLE_ONLINE_PLATFORM,
} from "./onlinePlatform.ts";

test("online development mock is opt-in and unavailable by default", () => {
  assert.deepEqual(
    resolveOnlinePlatformSnapshot({ nodeEnv: "development" }),
    UNAVAILABLE_ONLINE_PLATFORM,
  );
});

test("production ignores the online development mock flag", () => {
  assert.deepEqual(
    resolveOnlinePlatformSnapshot({ nodeEnv: "production", mockEnabled: "1" }),
    UNAVAILABLE_ONLINE_PLATFORM,
  );
});

test("explicit non-production mock exposes valid privacy-safe fixtures", () => {
  const snapshot = resolveOnlinePlatformSnapshot({
    nodeEnv: "development",
    mockEnabled: "1",
  });
  assert.equal(snapshot.mode, "signedIn");
  assert.equal(snapshot.source, "developmentMock");
  assert.match(snapshot.account?.friendCode ?? "", /^[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  assert.equal(new Set(snapshot.matches.map(({ id }) => id)).size, snapshot.matches.length);
  assert.equal(new Set(snapshot.friends.map(({ id }) => id)).size, snapshot.friends.length);
  assert.equal("email" in (snapshot.account ?? {}), false);
  assert.equal("token" in (snapshot.account ?? {}), false);
});
