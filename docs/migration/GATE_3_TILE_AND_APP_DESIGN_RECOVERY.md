# Gate 3 tile and app-design recovery

Date: 2026-12-15

## Scope

Audit the maintained Tinesty client against the owner's approved app-library,
navigation, portrait, status, theme/audio, and shared physical-tile decisions.
Restore presentation regressions without changing game rules or engine state.

## Audit result

- **Diverged and repaired:** Word Slide normal, Lightning, and Waterfall letter
  pieces were still flat. They now use the shared raised tile and explicit
  selected state while empty spaces remain recessed.
- **Diverged and repaired:** Investment Tinesty occupied/held coordinate pieces
  were flat. They now use the shared raised surface. Empty non-hand coordinates
  remain recessed so the board does not become a wall of floating squares.
- **Already aligned:** Busted, Run Down, and Frustration use the shared raised
  surface. Run Down and Frustration retain presentation-only hand arrangement.
- **Already aligned:** the owner-approved compact six-game library, game order,
  artwork mapping, home bottom tabs, and secondary-screen top icon navigation.
- **Already aligned:** home/back behavior, portrait-only native declarations,
  settings API status dot plus full message, device/custom themes, sound/music
  volume, gameplay-only music, and default-color reset.
- **Intentional exception:** Transport Tinesty's dense connected map remains
  flat because raised independent cells would obscure route topology. Its
  approved library art remains raised.

## Safety and rollback

No gameplay, scoring, save shape, persistence, API, schema, dependency, AWS
resource, publication, or cost changed. Rollback is limited to the four game
surface class changes, the design-contract test, and these documentation
records.

## Verification

- All 406 TypeScript tests pass, including the new tile/app-shell contracts.
- ESLint passes.
- The 20-route static production build passes.
- The authoritative-origin guard passed twice and Capacitor synchronized the
  verified export into Android and iOS.
- Android and signed generic-device iOS builds pass.
- The final Android artifact contains the expected authoritative-origin marker.
- The phone was not connected and the paired iPad was unavailable at install
  time, so physical touch acceptance of this particular build remains pending;
  no older artifact was installed as a substitute.
