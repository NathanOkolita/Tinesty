import type { OnlineAccount } from "./onlinePlatform.ts";

export const AUTH_API_V1 = {
  exchangeProviderAssertion: "/v1/auth/sessions",
  refreshSession: "/v1/auth/sessions/refresh",
  revokeSession: "/v1/auth/sessions/revoke",
  recentReauthentication: "/v1/auth/reauth",
} as const;

export const ACCESS_TOKEN_LIFETIME_SECONDS = 24 * 60 * 60;
export const REFRESH_INACTIVITY_LIFETIME_SECONDS = 30 * 24 * 60 * 60;

export type IdentityProvider = "apple" | "google" | "development";

export type ProviderAssertionRequest = Readonly<{
  provider: IdentityProvider;
  assertion: string;
  nonce: string;
}>;

export type RefreshSessionRequest = Readonly<{
  refreshToken: string;
}>;

export type RevokeSessionRequest = Readonly<{
  refreshToken: string;
}>;

export type AuthSessionTokens = Readonly<{
  accessToken: string;
  accessExpiresAt: string;
  refreshToken: string;
  refreshExpiresAt: string;
}>;

export type AuthSessionResponse = Readonly<{
  sessionId: string;
  account: OnlineAccount;
  tokens: AuthSessionTokens;
}>;

export type RecentReauthenticationResponse = Readonly<{
  reauthGrant: string;
  expiresAt: string;
}>;

export type AuthErrorCode =
  | "auth_invalid_assertion"
  | "auth_invalid_nonce"
  | "auth_refresh_invalid"
  | "auth_refresh_expired"
  | "auth_refresh_reused"
  | "auth_access_expired"
  | "auth_session_revoked"
  | "auth_recent_reauthentication_required"
  | "auth_provider_unavailable"
  | "auth_rate_limited";

export type AuthErrorResponse = Readonly<{
  code: AuthErrorCode;
  message: string;
  correlationId: string;
}>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function hasExactKeys(record: Record<string, unknown>, expected: readonly string[]) {
  const actual = Object.keys(record).sort();
  const sortedExpected = [...expected].sort();
  return actual.length === sortedExpected.length
    && actual.every((key, index) => key === sortedExpected[index]);
}

function isNonemptyString(value: unknown, maximum = 8_192): value is string {
  return typeof value === "string"
    && value.length > 0
    && value.length <= maximum
    && value.trim() === value;
}

function isIsoTimestamp(value: unknown): value is string {
  if (typeof value !== "string") return false;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/.test(value)) return false;
  return !Number.isNaN(new Date(value).valueOf());
}

function parseAccount(value: unknown): OnlineAccount {
  if (!isRecord(value) || !hasExactKeys(value, ["playerId", "displayName", "avatarId", "avatarBackground", "friendCode"])) {
    throw new Error("The authentication response contained an invalid account");
  }
  if (
    !isNonemptyString(value.playerId, 128)
    || !isNonemptyString(value.displayName, 128)
    || !isNonemptyString(value.avatarId, 64)
    || !isNonemptyString(value.avatarBackground, 32)
    || !isNonemptyString(value.friendCode, 9)
    || !/^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(value.friendCode)
  ) {
    throw new Error("The authentication response contained an invalid account");
  }
  return {
    playerId: value.playerId,
    displayName: value.displayName,
    avatarId: value.avatarId,
    avatarBackground: value.avatarBackground,
    friendCode: value.friendCode,
  };
}

function parseTokens(value: unknown): AuthSessionTokens {
  if (!isRecord(value) || !hasExactKeys(value, [
    "accessToken",
    "accessExpiresAt",
    "refreshToken",
    "refreshExpiresAt",
  ])) {
    throw new Error("The authentication response contained invalid session credentials");
  }
  if (
    !isNonemptyString(value.accessToken)
    || !isIsoTimestamp(value.accessExpiresAt)
    || !isNonemptyString(value.refreshToken)
    || !isIsoTimestamp(value.refreshExpiresAt)
  ) {
    throw new Error("The authentication response contained invalid session credentials");
  }
  return {
    accessToken: value.accessToken,
    accessExpiresAt: value.accessExpiresAt,
    refreshToken: value.refreshToken,
    refreshExpiresAt: value.refreshExpiresAt,
  };
}

/**
 * Strict response parsing rejects accidental PII additions instead of silently
 * retaining them in client state. Tokens returned here must be handed directly
 * to the in-memory/native credential boundary and never logged.
 */
export function parseAuthSessionResponse(value: unknown): AuthSessionResponse {
  if (!isRecord(value) || !hasExactKeys(value, ["sessionId", "account", "tokens"])) {
    throw new Error("The authentication response has an unsupported shape");
  }
  if (!isNonemptyString(value.sessionId, 128)) {
    throw new Error("The authentication response contained an invalid session identifier");
  }
  return {
    sessionId: value.sessionId,
    account: parseAccount(value.account),
    tokens: parseTokens(value.tokens),
  };
}
