# Identity and session architecture

Date: 2026-12-11

Status: **Provider-neutral contract implemented; live authentication not implemented**

## Privacy boundary

Tinesty authenticates with Apple or Google provider assertions and never
handles a password. The server keys an identity by a keyed digest of provider
and stable provider subject. It does not retain provider email, name, profile
photo, phone number, contacts, or location. The account response contains only
Tinesty's opaque player ID, generated display name, preset avatar ID, and
private friend code.

Provider assertion and token values are secrets. They must be redacted from
structured logs, metrics, correlation details, crash reports, diagnostics, and
test snapshots. The client treats token formats as opaque and never parses them.

## Version 1 HTTP contract

All requests use JSON over HTTPS. Successful session exchange and refresh
return the same strict response shape. Unknown response fields are rejected by
the client so an accidental PII addition does not silently enter application
state.

- `POST /v1/auth/sessions`: exchange an `apple` or `google` provider assertion
  plus a one-time nonce for a Tinesty session.
- `POST /v1/auth/sessions/refresh`: rotate an opaque refresh credential and
  issue a new access credential.
- `POST /v1/auth/sessions/revoke`: idempotently revoke the supplied refresh
  credential and its server-side session.
- `POST /v1/auth/reauth`: while authenticated, exchange a fresh provider
  assertion and nonce for a short-lived, memory-only recent-reauth grant.

The exchange request contains exactly `provider`, `assertion`, and `nonce`.
Refresh/revoke requests contain exactly `refreshToken`. A successful session
response contains `sessionId`, the privacy-minimal `account`, and `tokens` with
access/refresh values and absolute expiration timestamps.

The approved access-token lifetime is 24 hours. Refresh validity expires after
30 days without successful refresh activity. Every successful refresh rotates
the refresh credential. The future server stores only a keyed token digest,
supports session revocation, and applies authorization independently of token
possession.

Stable error codes distinguish invalid assertion/nonce, invalid/expired/reused
refresh credentials, expired access, revoked session, recent-reauth required,
provider unavailability, and rate limiting. Errors also carry a safe message
and correlation ID, never credential data.

## Native client lifecycle

The pure client state machine covers unavailable, signed out, restoring,
authenticating, signed in, refreshing, recent reauth required, signing out, and
recoverable/nonrecoverable error states. Invalid transitions throw instead of
inventing a session.

Session state contains no access token, refresh token, provider assertion,
nonce, or reauth grant:

- access tokens and reauth grants remain in memory only;
- only the versioned refresh envelope is stored through native secure storage;
- browser development never stores a credential;
- expired/revoked credentials become an explicit signed-out reason;
- corrupt secure storage is reported without silent deletion; and
- local/offline games remain available in every online-session state.

No background refresh or periodic polling is permitted. Refresh occurs on
foreground demand, such as app opening, manual online refresh, or an authorized
request requiring a valid access token.

## Current implementation boundary

TypeScript and Go define matching provider-neutral payloads, endpoint paths,
lifetimes, and error codes. No Go route is registered, no authentication table
or migration is added, and no client HTTP adapter calls these paths. The legacy
`x-development-player-key` flow remains a separately gated local-development
shim and is not a production session implementation.

Before live integration, add the server session/digest/revocation schema,
provider assertion verification, nonce/replay controls, bearer authorization,
refresh rotation/reuse handling, redaction tests, and a client orchestrator that
commits rotated refresh credentials before exposing the new in-memory session.
Apple and Google enrollment and native SDK selection remain separate approval
and dependency decisions.
