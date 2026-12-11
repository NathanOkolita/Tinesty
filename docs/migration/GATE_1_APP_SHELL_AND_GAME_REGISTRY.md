# Gate 1 shared shell and game registry

Date: 2026-12-10

Branch: `codex/migrate-word-slide-baseline`

Result: **Verified bounded Gate 1 slice; the full shared-client foundation is not complete**

## Scope

This change establishes a reusable application shell and an authoritative,
typed client registry for the six approved launch games. It preserves the
imported game implementations, gameplay rules, stored data, routes, package
identifiers, and backend behavior.

## Implementation

- Extracted the existing global home/back/leaderboard/settings navigation from
  the Word Slide state provider into `AppShell`. Its rendering, route behavior,
  API status indicator, safe-area handling, and Tinesty mark are unchanged.
- Added `GAME_REGISTRY` as the central client inventory for Word Slide,
  Investment Tinesty, Busted, Transport Tinesty, Run Down, and Frustration.
- Preserved `investment-dynasty` and `high-roller` as compatibility IDs and
  preserved all four existing game route prefixes.
- Run Down and Frustration appear as planned games but deliberately have no
  route, so the client does not advertise an unusable screen.
- Retained `gameCatalog.ts` as a deprecated compatibility re-export rather than
  deleting an existing module boundary.
- Removed superseded Ten-Two and Dominoes cards from the player-facing launch
  library. Their historical specifications remain in documentation; this does
  not delete game data or implementation files.

## Verification evidence

Environment: local devcontainer; no network service or device deployment.

- `npm run test:words --workspace @tinesty/web`: 56 passed, 0 failed. Four new
  registry tests cover the approved launch set, stable routes/IDs, planned-game
  route suppression, and Word Slide subroute lookup.
- `npm run lint --workspace @tinesty/web`: exit 0.
- `npm run build --workspace @tinesty/web`: exit 0; Next.js 16.5.1 generated
  the same 14 static pages.
- The first production-build attempt exposed an optional-route type-narrowing
  error. Planned entries were made explicit and the complete build was rerun
  successfully; no runtime defect was accepted.

The existing Node typeless-module warning remains during TypeScript tests. It
is unchanged and non-failing.

## Resources, costs, and rollback

- No AWS request, infrastructure resource, external service, mobile install,
  deployment, dependency, schema, or cost change occurred.
- Rollback is a Git revert of this bounded change. No data migration is needed.

## Gate boundary

The application-shell and game-registry portion of Gate 1 is implemented and
verified. Native SQLite/local-storage compatibility, local profiles, shared
settings/accessibility services, common setup/history/results, and full native
regression remain. The next bounded slice should define the local persistence
interface and compatibility-import contract without moving or deleting current
player data.

