# Gate 3 shared local game sessions and Run Down

Date: 2026-12-11

## Scope

This checkpoint moves the local roadmap from shell work into reusable gameplay:

- add one versioned local-game save envelope shared by future Tinesty games;
- use the existing native SQLite `game_saves` table on Android and iOS;
- keep an isolated browser-development mock rather than treating browser storage as native authority;
- reject incompatible or corrupt state without modifying its stored bytes; and
- integrate the first deterministic local Run Down engine and playable portrait UI.

No current-version save was migrated. The approved retirement of old game data remains unchanged.

## Shared session boundary

`apps/web/src/lib/localGameRepository.ts` owns stable save ID, game ID, local profile ID, rules version, lifecycle status, timestamps, and game-owned state. Each game supplies a strict state validator when reading. Native writes are SQLite upserts; browser development uses the isolated `tinesty:browser-game-saves:v1` mock collection.

Run Down stores one resumable local session per active local player. Setup, every committed action, and final results are persisted. A malformed or older save enters visible read-only recovery and is never silently reset or overwritten.

## Run Down local preview

The new engine implements the controlling local rules for:

- 104 unique physical tiles and deterministic dealing;
- private three-face-up selection and pass-around handoff;
- two to four humans/computers using the shared Dickens roster;
- equal-or-higher play, matching multi-tile plays, mandatory pickup, and blind reveals;
- 2 reset, 10 clear, and four-consecutive-value clear with chained extra actions;
- draw-to-five timing and hand, face-up, then face-down progression; and
- immediate victory with remaining-tile standings.

The game library exposes Run Down as a playable preview at `/games/run-down`. Its offline guide is bundled in Rules.

## Evidence

- 143 TypeScript tests pass, including engine rules, 104-tile conservation, strict save validation, and repository corruption preservation.
- ESLint passes.
- The optimized production build completes and contains `/games/run-down` (18 routes total).
- `git diff --check` passes.

## Deferred follow-up

- difficulty/personality-driven computer decisions and seeded simulation campaigns;
- animations, optional tutorial, statistics, achievements, and detailed positive records;
- online authoritative batching, idempotency, and resynchronization; and
- physical Android/iPad acceptance of the route and SQLite resume behavior.

No dependency, AWS action, deployment, publication, device install, resource, or cost changed in this checkpoint.
