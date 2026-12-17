import assert from "node:assert/strict";
import test from "node:test";
import { createAuthHttpClient, createOnlinePlatformTransport, OnlineApiError } from "./onlinePlatformHttp.ts";

test("platform transport adds bearer credential without persisting it", async () => {
  let captured: RequestInit | undefined;
  const transport = createOnlinePlatformTransport("https://api.example.test/", async (_input, init) => {
    captured = init;
    return new Response(JSON.stringify([]), { status: 200, headers: { "Content-Type": "application/json" } });
  });
  assert.deepEqual(await transport("/v1/matches", { method: "GET", accessToken: "opaque" }), []);
  assert.equal((captured?.headers as Record<string, string>).Authorization, "Bearer opaque");
  assert.equal(String(transport).includes("opaque"), false);
});

test("auth transport strictly parses privacy-minimal sessions", async () => {
  const client = createAuthHttpClient("https://api.example.test", async () => new Response(JSON.stringify({
    sessionId: "session",
    account: { playerId: "player", displayName: "Oliver Twist", avatarId: "victorian_male_01", avatarBackground: "violet", friendCode: "ABCD-2345" },
    tokens: { accessToken: "access", accessExpiresAt: "2026-12-15T12:00:00Z", refreshToken: "refresh", refreshExpiresAt: "2027-01-14T12:00:00.123456Z" },
  }), { status: 201, headers: { "Content-Type": "application/json" } }));
  const session = await client.exchange({ provider: "development", assertion: "key", nonce: "nonce" });
  assert.equal(session.account.friendCode, "ABCD-2345");
});

test("transport exposes bounded API errors", async () => {
  const transport = createOnlinePlatformTransport("https://api.example.test", async () => new Response(JSON.stringify({ message: "stale" }), { status: 409 }));
  await assert.rejects(() => transport("/v1/matches/one/turns", { method: "POST", accessToken: "opaque", body: {} }), (error: unknown) => error instanceof OnlineApiError && error.status === 409);
});
