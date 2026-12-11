# Gate 3 client navigation foundation

Date: 2026-12-11

Status: **Locally verified; online identity and data are not connected**

## Implemented

- The shared top navigation now exposes the approved Matches, Friends,
  Trophies, and Settings destinations while preserving the Tinesty home mark,
  one-screen Back behavior, existing `/leaderboard` compatibility route, and
  API status indicator.
- The compact icon sizing supports the complete navigation set on portrait
  phones without moving controls into the device navigation area.
- The home-page ongoing-match card now opens the dedicated Matches screen.
- Matches presents separate future areas for the player's turn, waiting games,
  and invitations. Friends explains private connections and the approved
  no-password/no-PII direction.
- Both screens explicitly report that account sign-in is not connected. They do
  not fabricate an authenticated player, request online data, or interfere with
  offline games.

## Decision traceability

This implements the shared home/back/matches/friends/trophy/settings shell from
APP-001–023 and the private-friends/asynchronous-match presentation from
APP-002–009 and APP-024–035. It does not resolve or implement provider
enrollment, token storage, account linking, settlement, or other open platform
questions.

## Evidence

- 99 TypeScript tests pass, including three navigation-order, uniqueness, and
  accessibility-contract tests.
- ESLint passes.
- The Next.js 16.5.1 production build passes and statically generates 16 routes,
  including `/matches` and `/friends`.

## Resource, cost, and rollback impact

No dependency, database schema, credential, provider integration, native
package, device installation, AWS API call, image publication, deployment,
resource, or cost changed. Reverting this checkpoint removes the two routes and
restores the prior two-item top navigation without affecting game or player
data.

## Next local slice

Add a typed account/session boundary with an explicitly unavailable production
adapter and compile-time local development mock. Do not persist tokens or add a
native secure-storage dependency until that security-sensitive choice is
reviewed.
