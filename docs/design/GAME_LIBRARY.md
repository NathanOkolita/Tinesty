# Approved Tinesty game library

Status: **Owner approved and authoritative**
Approved reference: [`assets/approved-game-library.png`](assets/approved-game-library.png)
Latest owner refinement: 2026-12-16

This decision supersedes the earlier status-grouped library, compact letter
placeholders, and later artwork approximations. Changes to this composition
require explicit owner review and approval before implementation or device
deployment.

## Required composition

- There is no application top bar. The library begins directly with the game
  grid below the device safe area.
- The **Choose a game** heading and shared **Rules** button are removed.
- The current generated local-player context appears below the complete game
  grid with the number of active games. A current **Your turn** match follows
  it when present.
- The six cards appear in this order: Word Slide, Investment Tinesty, Busted,
  Transport Tinesty, Run Down, Frustration.
- Each card uses its approved square artwork, the game name, and **Tap to
  play**. Do not add descriptions, preview/status pills, arrows, or resume
  badges to these cards.
- Every card has a small circled question-mark control in its upper-right
  corner. That control opens the bundled rules and information anchored to the
  selected game without activating the play link.
- The persistent bottom bar contains Home, Matches, Friends, Awards, and
  Settings. Home is synonymous with this game library and uses the purple
  Tinesty **T** tile without a white background, never a house icon.
- Cards and artwork retain the approved raised physical-tile appearance.

## Durable implementation controls

- `apps/web/src/lib/gameLibraryDesign.ts` owns the exact order and artwork.
- `apps/web/src/lib/gameLibraryDesign.test.ts` protects that composition.
- Production icons in `apps/web/public/game-library/` preserve the approved
  reference composition. The Run Down production asset is repaired only to
  restore its previously clipped right edge.

## Approved artwork refinement — 2026-12-15

The owner approved these replacements while retaining the composition above:

- **Busted:** crimson raised square with six alternating violet `1` and rose
  `5` number tiles and small celebration bursts. The former amber dice-pip
  artwork is superseded.
- **Transport Tinesty:** violet raised square with white orthogonal routes,
  central hub, car at left, train at upper right, and ship at lower right.
- **Run Down:** teal raised square with an orange `10`, cyan `2`, muted tiles
  behind them, an orange/yellow upper sweep, and cyan lower sweep. The former
  outlined `9`, `8`, and `7` composition is superseded. The complete tile is
  centered with even breathing room and no transform or cropped edge.

The exact approved files are protected by SHA-256 assertions in
`gameLibraryDesign.test.ts`. The approved artwork, two-column grid, game order,
card labels, and bottom navigation are unchanged.
