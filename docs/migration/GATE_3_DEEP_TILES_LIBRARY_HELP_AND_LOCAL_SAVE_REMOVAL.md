# Gate 3 deep tiles, library help, and local-save removal

Date: 2026-12-16

Status: **Implemented and natively installed; owner visual acceptance pending**

## Owner decisions

- All discrete physical game pieces must read as real tiles with an apparent
  depth near 20% of their width/height, including a stronger Word Slide depth.
- Transport's connected 20×20 route map remains flat for topology readability;
  its discrete route-tile inventory uses the shared physical surface.
- The Home library begins with the six-game grid. Generated-player and active-
  match context appears below it.
- The library has no **Choose a game** heading or shared Rules button. Every
  game card has its own circled question-mark rules/info link.
- Active local saves can be individually and irreversibly removed.

## Implementation

- The shared `.tinesty-raised-tile` surface now derives a 7–12 px lower edge,
  top highlight, and cast shadow from one responsive depth variable. Pressing
  visibly compresses the tile; selection keeps the raised translation.
- Word Slide standard/Lightning/Waterfall, Investment Tinesty, Busted, Run
  Down, Frustration, and Transport's discrete route-tile inventory use it.
- Game help controls link to stable anchors in the bundled offline guide.
- The shared save repository can delete exactly one save scoped by save ID and
  profile in browser development storage or native SQLite. Matches provides a
  confirmed Remove action and preserves the save on any failure.

## Safety

- Game engines, rules, random streams, active-state schemas, and approved
  library artwork bytes are unchanged.
- Removing a local save is always an explicit player action. No broad cleanup
  or silent error recovery was added.

## Verification

- 411 TypeScript tests pass, including the new shared-depth, library layout,
  help-link, and profile-scoped delete contracts.
- Client lint and the 20-route production build pass.
- Focused library/Back acceptance passes on portrait phone and tablet.
- The authoritative source guard and Capacitor sync pass. Android and signed
  iOS artifacts contain the Tinesty source marker, install data-preservingly,
  and launch on the connected Pixel and iPad.
