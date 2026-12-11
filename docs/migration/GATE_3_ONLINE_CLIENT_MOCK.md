# Gate 3 online client contract and development mock

Date: 2026-12-11

Status: **Locally verified; no authentication or live online data**

## Implemented

- Added typed privacy-minimal account, friend, and asynchronous-match summaries
  for the client. The account shape contains only an internal player ID,
  generated display name, preset-avatar ID, and private friend code.
- Added an unavailable default snapshot used by every production build and by
  development unless the mock is explicitly enabled.
- Added an opt-in compile-time development mock via
  `NEXT_PUBLIC_TINESTY_ONLINE_MOCK=1`. It is ignored when `NODE_ENV` is
  `production`, is visibly labeled in the UI, performs no request, and contains
  no credential, token, email, provider name, photo, or location.
- Matches and Friends now render their unavailable state or the typed
  development fixtures from the same boundary. Existing offline games remain
  independent.

## Security and privacy boundary

This checkpoint does not implement OAuth/OIDC, accept provider assertions,
store access or refresh tokens, create accounts, call the legacy development
identity endpoints, or add a secure-storage dependency. The mock cannot be
enabled in a production build even if the public environment variable is set.

## Evidence

- 102 TypeScript tests pass. New tests prove opt-in behavior, production mock
  rejection, valid `XXXX-XXXX` fixture codes, unique fixture identifiers, and
  absence of email/token fields.
- ESLint passes.
- The warm Next.js 16.5.1 production build compiles in 4.0 seconds, completes
  TypeScript in 5.2 seconds, and statically generates all 16 routes.

## Resource, cost, and rollback impact

No dependency, schema, credential, native package, device install, API request,
AWS action, image publication, deployment, resource, or cost changed. Removing
the typed module and restoring the two pages returns the preceding honest empty
states without affecting stored data.

## Decision boundary

Real sign-in needs secure native storage for rotated refresh credentials and a
provider assertion/callback implementation. The repository currently has no
approved secure-storage dependency. Review and explicitly approve that
security-sensitive dependency before storing any authentication credential.
