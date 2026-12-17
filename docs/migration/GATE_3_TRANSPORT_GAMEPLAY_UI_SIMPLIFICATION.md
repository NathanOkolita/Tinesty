# Gate 3 Transport gameplay UI simplification

Date: 2026-12-13

## Outcome

Transport Tinesty retains the existing playable `transport-local-31` rules and
board while reducing the number of simultaneous controls, messages, and panels
shown during a turn. The board remains the primary gameplay surface.

## Interaction changes

- A compact turn dock immediately above the board now shows the active player,
  cash, tile supply, current construction mode, the short contextual instruction,
  and the primary turn actions.
- Board overlays use one labeled selector instead of a row of competing buttons.
- Detailed costs and secondary turn guidance remain available in a collapsed
  **Turn help and costs** panel.
- Selecting a route opens a single workspace with contextual **Route**,
  **Develop**, **Acquire**, and **Move/remove** tabs. Only applicable tabs appear.
- Materials, public trading, private action cards, legal/card controls, and
  distribution-center removal are grouped under collapsed **More actions**.
- Player standings, acquisition immunity, and active public effects are collapsed
  by default.
- Blocking choices and turn review render as bottom decision sheets over the board
  rather than extending the page with another permanent window.
- The map header and leave control are shorter, while village selection retains a
  compact, explicit prompt.

No engine command, scoring rule, economy, save version, replay contract, or AI
policy changed.

## Verification

- Focused Transport Playwright acceptance: 6/6 passing across portrait phone and
  portrait tablet.
- TypeScript engine/client suite: 377/377 passing.
- Web lint: passing.
- Production static build: passing, 19 routes.
- Native synchronization: passing for Android and iOS.
- Android debug build, replacement install, launch, and live-process check:
  passing on the connected Pixel.
- iOS development build and replacement install: passing on the paired iPad.
  iPadOS denied launch until the installed developer profile is explicitly
  trusted on the device.

## Change and cost statement

No dependency, database, API, AWS resource, hosted deployment, publication, or
billable cost changed. Both native installs used replacement mode intended to
preserve application data. Rollback is the source-level reversal of the
presentation and focused test changes; Transport saves require no migration.
