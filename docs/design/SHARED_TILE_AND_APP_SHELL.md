# Shared physical tiles and app shell

Status: **Owner approved and authoritative**
Latest owner refinement: 2026-12-16

This document records the approved Tinesty visual decisions that previously
existed partly in chat and partly in implementation notes. It is a controlling
design record alongside `GAME_LIBRARY.md`.

## Shared physical-tile language

- Physical playing pieces use the same raised, rounded, three-dimensional tile
  treatment as the Tinesty mark: a lit top face, visible darker lower edge, and
  soft cast shadow.
- The visible lower edge targets the proportions of a 10 mm square physical
  tile that is 2 mm deep: approximately 20% of the tile width/height. The depth
  must remain clearly visible on both phone and tablet instead of reading as a
  thin drop shadow. Pressing compresses that depth; selecting retains the depth
  while adding the approved outline and scale increase.
- This applies to Word Slide letters in normal, Lightning, and Waterfall play;
  occupied or currently held Investment Tinesty coordinate pieces; all six
  Busted roll tiles; and Run Down and Frustration hand/table pieces.
- Selection is communicated with one clear outline and a small scale increase.
  Decorative double frames are not selection indicators.
- Playable Investment Tinesty hand coordinates remain highlighted on the board
  because the board itself is the approved hand presentation. Empty coordinates
  that are neither occupied nor in a hand remain recessed rather than appearing
  to be loose pieces.
- Word Slide empty spaces remain recessed. Only letters are raised.
- Transport Tinesty's 20×20 map cells remain a flat connected network so roads,
  rail, shipping, crossings, and towns read as continuous topology. Its library
  art and discrete route-tile inventory use the raised tile treatment; the tiny
  map grid is not a set of independent physical hand tiles.
- Kids-mode blocks retain their specialized shape/color treatment and existing
  depth because that design is intentionally distinct.

## Hand interaction

- Selected pieces must be visibly highlighted.
- Run Down and Frustration allow presentation-only reordering of the private
  hand. Reordering must not change engine state, legality, random streams,
  persistence events, or history.

## Local game lifecycle

- Every active local save is listed on Matches for its owning local profile.
- A player may remove one game in progress from that list through an explicit
  **Remove** action and irreversible confirmation. The delete is scoped to the
  save ID and owning profile; it never removes another profile's save.
- If storage cannot complete the removal, the save remains preserved and the
  player receives a clear failure message.

## App shell

- Every application screen uses one persistent bottom navigation bar. There is
  no application-level top navigation bar.
- The bottom destinations are Home, Matches, Friends, Awards, and Settings in
  that order. Home and the game library are synonymous. Home uses the purple
  Tinesty **T** tile without a white background rather than a house icon.
- A contextual Back action appears in the same bottom bar on every non-library
  screen. It returns one screen when history exists and otherwise returns to
  the game library. Android's system Back follows the same policy and exits
  only from the library.
- The Settings icon carries the red/green API status dot. Settings contains the
  full connected/disconnected explanation.
- Screen content reserves the device bottom safe area and navigation height.
- Route-specific controls may not recreate the removed application top bar.
- Native Android and iOS remain portrait-only under the current approval.

## Regression controls

- `tilePresentationDesign.test.ts` protects shared physical-tile adoption and
  the app-shell navigation contract.
- `gameLibraryDesign.test.ts` protects the separate approved library layout and
  artwork bytes.
- Native synchronization is guarded by `assert-mobile-build-origin.mjs` so the
  historical Word Slide workspace cannot replace this shell.
