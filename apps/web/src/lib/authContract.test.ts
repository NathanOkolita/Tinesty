import assert from "node:assert/strict";
import test from "node:test";
import {
  ACCESS_TOKEN_LIFETIME_SECONDS,
  AUTH_API_V1,
  parseAuthSessionResponse,
  REFRESH_INACTIVITY_LIFETIME_SECONDS,
  type ProviderAssertionRequest,
} from "./authContract.ts";

const validResponse = {
  sessionId: "session-opaque-1",
  account: {
    playerId: "player-opaque-1",
    displayName: "Oliver Twist",
    avatarId: "victorian_male_01",
    avatarBackground: "violet",
    friendCode: "7K4M-2P9Q",
  },
  tokens: {
    accessToken: "access-opaque-1",
    accessExpiresAt: "2026-12-12T12:00:00.000Z",
    refreshToken: "refresh-opaque-1",
    refreshExpiresAt: "2027-01-10T12:00:00.000Z",
  },
};

test("versioned authentication endpoints are distinct and HTTPS-path safe", () => {
  const endpoints = Object.values(AUTH_API_V1);
  assert.equal(new Set(endpoints).size, endpoints.length);
  for (const endpoint of endpoints) assert.match(endpoint, /^\/v1\/auth\/[a-z/-]+$/);
});

test("approved token lifetimes are explicit contract constants", () => {
  assert.equal(ACCESS_TOKEN_LIFETIME_SECONDS, 86_400);
  assert.equal(REFRESH_INACTIVITY_LIFETIME_SECONDS, 2_592_000);
});

test("provider assertion request contains no profile or password fields", () => {
  const request: ProviderAssertionRequest = {
    provider: "apple",
    assertion: "provider-assertion",
    nonce: "one-time-nonce",
  };
  const serialized = JSON.stringify(request);
  for (const forbidden of ["email", "password", "photo", "phone", "providerName"]) {
    assert.equal(serialized.includes(forbidden), false);
  }
});

test("strict session parsing accepts only the privacy-minimal response", () => {
  assert.deepEqual(parseAuthSessionResponse(validResponse), validResponse);
  assert.throws(
    () => parseAuthSessionResponse({
      ...validResponse,
      account: { ...validResponse.account, email: "not-retained@example.test" },
    }),
    /invalid account/,
  );
  assert.throws(
    () => parseAuthSessionResponse({
      ...validResponse,
      tokens: { ...validResponse.tokens, refreshExpiresAt: "next month" },
    }),
    /invalid session credentials/,
  );
});
