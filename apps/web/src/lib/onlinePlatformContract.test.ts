import assert from "node:assert/strict";
import test from "node:test";
import { createOnlinePlatformClient, platformFriendInvitationPath, platformMatchInvitationPath, platformMatchRematchPath, platformMatchTurnPath } from "./onlinePlatformContract.ts";

test("online platform paths are versioned and encode match identifiers", () => {
  assert.equal(platformMatchTurnPath("match / one"), "/v1/matches/match%20%2F%20one/turns");
  assert.equal(platformMatchInvitationPath("one"), "/v1/matches/one/invitation");
  assert.equal(platformMatchRematchPath("one"), "/v1/matches/one/rematch");
  assert.equal(platformFriendInvitationPath("request / one"), "/v1/friend-invitations/request%20%2F%20one");
});

test("friend and match invitation decisions use authenticated shared endpoints", async () => {
  const calls: unknown[] = [];
  const client = createOnlinePlatformClient(async (path, init) => { calls.push({ path, init }); return {} as never; });
  await client.decideMatchInvitation("token", "match-1", "accepted");
  await client.decideFriendInvitation("token", "friend-1", "declined");
  assert.deepEqual(calls, [
    { path: "/v1/matches/match-1/invitation", init: { method: "POST", accessToken: "token", body: { decision: "accepted" } } },
    { path: "/v1/friend-invitations/friend-1", init: { method: "POST", accessToken: "token", body: { decision: "declined" } } },
  ]);
});

test("online client forwards access tokens without storing them", async () => {
  const calls: unknown[] = [];
  const client = createOnlinePlatformClient(async (path, init) => { calls.push({ path, init }); return [] as never; });
  await client.listMatches("memory-only-token");
  assert.deepEqual(calls, [{ path: "/v1/matches", init: { method: "GET", accessToken: "memory-only-token" } }]);
  assert.equal(JSON.stringify(client).includes("memory-only-token"), false);
});

test("turn submission carries revision and idempotency boundary", async () => {
  const calls: unknown[] = [];
  const client = createOnlinePlatformClient(async (path, init) => { calls.push({ path, init }); return {} as never; });
  await client.submitTurn("token", "match-1", { expectedRevision: 4, idempotencyKey: "turn-4", command: { kind: "play" } });
  assert.deepEqual(calls, [{ path: "/v1/matches/match-1/turns", init: { method: "POST", accessToken: "token", body: { expectedRevision: 4, idempotencyKey: "turn-4", command: { kind: "play" } } } }]);
});
