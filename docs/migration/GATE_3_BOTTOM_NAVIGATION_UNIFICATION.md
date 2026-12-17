# Gate 3 bottom navigation unification

Date: 2026-12-16

Status: **Locally and natively verified; owner visual review pending**

## Owner decision

The owner permanently superseded the prior split shell. Tinesty must use one
bottom application navigation bar on every route and no application-level top
bar. Home uses the Tinesty **T** tile rather than a house. Non-library screens
place Back in the bottom bar.

## Implementation

- `AppShell` now wraps library, game, and secondary routes with one bottom bar.
- The destination order is Home, Matches, Friends, Awards, Settings.
- Home is the game library and is active for all `/game` and `/games` routes.
- Home uses the purple Tinesty tile and white **T** directly on the transparent
  navigation surface; it has no white icon background.
- Back appears on every non-library route and keeps the existing history-or-
  library behavior; Android system Back is unchanged.
- Settings retains the API-status dot and full status message.
- Global main-content spacing reserves both the top device safe area and the
  bottom bar/native safe area.
- Fixed dialogs, notifications, and maximized Word Slide boards reserve the
  same bar offset, so actions remain visible and tappable.
- The former library header and secondary-screen top navigation were removed.

## Durable authority

- `docs/design/NAVIGATION.md` is the controlling design record.
- `MASTER_SPECIFICATION.md`, `DECISION_REGISTRY.md`, `AGENTS.md`, and the
  always-applied `.cursor/rules/tinesty-navigation.mdc` reference or enforce it.
- `GAME_LIBRARY.md` and `SHARED_TILE_AND_APP_SHELL.md` now match the decision.

## Verification

- 13 focused navigation, Back, library, shared-design, and fixed-surface tests
  pass.
- Client lint passes.
- The production build passes and statically generates all 20 routes.
- Source inspection confirms every route is wrapped by `AppShell` and no other
  application main navigation exists under `apps/web/src`.
- All 32 production-export lifecycle scenarios pass on portrait phone and
  portrait tablet, including every local game and Word Slide submode Back flow.
- The authoritative source guard and Capacitor sync pass after updating the
  guard from the superseded split shell to this permanent bottom-only contract.
- Android and signed iOS builds contain the authoritative Tinesty source marker,
  install successfully on the connected Pixel and iPad, and launch on both.
- The owner-reported Run Down library crop is now inset and optically centered
  while retaining the approved artwork. The Home label and transparent Tinesty
  mark pass focused source-contract tests, lint, the 20-route build, guarded
  native sync, both native builds, source-marker checks, installation, and
  launch on the connected Pixel and iPad.

Owner visual/touch review of the physical safe areas remains. No dependency,
gameplay rule, persistence, API, schema, AWS resource, deployment, publication,
or cost changed.
