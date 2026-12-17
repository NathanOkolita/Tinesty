# Gate 3 shared tile surfaces and hand arrangement

The generic letter-placeholder rollback and the later status-grouped artwork approximation were rejected during device review. `docs/design/GAME_LIBRARY.md` and its checked-in reference image are the authoritative library design; this checkpoint also applies the shared raised-tile treatment within game play and setup surfaces.

Date: 2026-12-15

## Outcome

- The maintained Tinesty repository is the sole implementation and build
  source for this work. No application code reads from or builds against the
  retired recovery workspace; `docs/source` remains provenance only.
- Run Down, Frustration, and Busted share one raised-tile visual language.
  Selection is a single explicit outline instead of a second decorative frame.
- Run Down and Frustration provide an explicit **Arrange hand** mode. Arrow
  controls move a tile one display position at a time. Arrangement is scoped
  to the private player's hand and reconciles safely as tiles enter or leave.
- Arrangement does not alter engine state, legality, random streams, saved
  events, or history. Gameplay actions are hidden while arrangement mode is
  active so arranging cannot be mistaken for playing.

## Evidence

- All 401 TypeScript tests pass, including focused tile-order coverage.
- ESLint passes.
- The 20-route static production build passes.
- Headless portrait acceptance confirms Run Down and Frustration arrangement
  controls and all six raised Busted tiles.

## Resource, cost, and rollback

- No dependency, API, database, native identifier, AWS resource, deployment,
  publication, or cost changed.
- Rollback is limited to the shared tile CSS/component, the two hand-order UI
  integrations, and this decision documentation.

## Native evidence and next gate

- Capacitor synchronized the verified static bundle into Android and iOS.
- The Android debug build passed, installed data-preservingly on the connected
  Pixel, launched, and was confirmed as the resumed foreground activity.
- The signed generic-device iOS build passed. The paired iPad was offline, so
  installation and physical touch acceptance remain the next device step.
