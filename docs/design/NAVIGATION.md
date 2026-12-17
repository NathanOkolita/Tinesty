# Tinesty application navigation

Status: **Owner approved and authoritative**
Approved: 2026-12-16

This is the controlling navigation decision for every Tinesty route. It
supersedes earlier records and screenshots that show an application top bar.

## Permanent contract

- Use one persistent application navigation bar at the bottom of every screen.
- Do not render an application-level top navigation bar.
- Keep destinations in this order: Home, Matches, Friends, Awards, Settings.
- Home and the game library are the same destination.
- Render Home with the purple Tinesty **T** tile on a transparent surrounding
  surface. Do not use a house, generic home icon, or white icon background.
- On every non-library screen, add Back to the bottom bar. Back returns one
  screen when application history exists and otherwise returns to Games.
- Android system Back uses the same history/fallback policy and exits the app
  only from Home. iOS uses the visible bottom Back action.
- Keep the API status dot on Settings; the full status explanation remains on
  the Settings screen.
- Reserve bottom safe-area and bar height so gameplay and actions are not
  obscured by either Tinesty navigation or native system navigation.
- Game controls may appear near game content, but may not reproduce the removed
  application top bar.

## Regression controls

- `AppShell.tsx` owns the single shell for library, game, and secondary routes.
- `platformNavigation.ts` owns destination order and labels.
- `platformNavigation.test.ts` and `tilePresentationDesign.test.ts` protect the
  bottom-only shell, Tinesty Home mark, contextual Back action, and API dot.
