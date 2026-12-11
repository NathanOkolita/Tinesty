# Gate 3 session state and authentication contract

Date: 2026-12-11

Branch: `codex/migrate-word-slide-baseline`

Result: **Implemented and locally verified; no live authentication route**

## Scope

This no-network checkpoint defines the provider-neutral lifecycle and versioned
client/server contract needed before Apple or Google integration. It does not
register a Go handler, add a database migration, verify a provider assertion,
make an HTTP request, store a real token, or change visible signed-out/mock UI.

## Implementation

- Added matching TypeScript and Go contract types for Apple/Google assertion
  exchange, refresh rotation, revocation, recent reauthentication, the
  privacy-minimal Tinesty account, session credentials, and stable error codes.
- Encoded the approved 24-hour access-token and 30-day refresh-inactivity
  lifetimes in both clients and server packages.
- Added strict TypeScript response parsing. Unknown account/session fields are
  rejected, preventing an accidental email/photo/profile field from silently
  entering application state.
- Added a pure client state machine covering unavailable, signed out,
  restoring, authenticating, signed in, refreshing, recent reauth, signing out,
  and recoverable/nonrecoverable failures.
- Session state contains no token, provider assertion, nonce, or reauth grant.
  Invalid transitions raise an explicit error.
- Documented the contract and security boundaries in
  `docs/architecture/IDENTITY_AND_SESSIONS.md`.

The existing `x-development-player-key` server behavior remains a gated legacy
development shim. It was not expanded, registered as production auth, or called
from the client.

## Verification evidence

- 117 TypeScript tests passed (nine new contract/state tests).
- ESLint exited 0.
- Next.js 16.5.1 production build exited 0 and generated all 16 routes.
- Full `go test ./...` passed, including the new auth contract package.
- Go formatting completed with the pinned Go 1.24.7 tools container.

Tests prove endpoint uniqueness/versioning, approved lifetimes, privacy-minimal
provider/account shapes, strict response rejection, complete normal lifecycle,
expired/revoked/corrupt distinctions, token-free error state, honest platform
mode mapping, and rejection of invalid transitions.

## Resource and rollback impact

No dependency, database schema, provider enrollment, credential, HTTP request,
native project, device install, AWS action, image publication, deployment,
resource, or cost changed. Rollback is a Git reversal; there is no data to
migrate or revoke.

## Next approval boundary

Live authentication requires a server session/token-digest/revocation schema,
nonce and replay controls, provider verification, bearer authorization,
rotation/reuse semantics, and client orchestration. These are security-sensitive
server behavior. Apple/Google enrollment and native SDK dependencies also remain
separate decisions. Do not register the documented endpoints until those
controls and tests are approved as one bounded implementation slice.
