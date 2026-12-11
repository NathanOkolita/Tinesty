# Gate 3 navigation accessibility

Date: 2026-12-11

## Outcome

The shared Tinesty shell now gives keyboard and assistive-technology users the
same route context that visual navigation already provided.

- A keyboard-focusable Skip to content link bypasses the persistent top
  navigation and respects the device safe area.
- Route changes update the document title with the player-facing destination.
- A polite live region announces the new destination without exposing internal
  compatibility route names.
- Game routes use current player-facing names such as Busted and Investment
  Tinesty while their historical URL paths remain unchanged.

The Home title remains simply `Tinesty`. Unknown routes also fall back to the
safe application title instead of displaying a fabricated destination.

## Boundaries

This checkpoint changes only shared navigation presentation. It does not alter
route paths, route availability, Back behavior, game rules, persistence,
authentication, API behavior, native projects, or infrastructure.

No dependency, device installation, AWS action, publication, deployment,
resource, or cost was introduced.

## Verification

- 127 TypeScript tests pass, including shared destinations, player-facing game
  names, special Word Slide modes, and unknown-route fallback.
- Client lint passes.
- The 17-route production build passes.

Physical screen-reader and external-keyboard acceptance remains a release
acceptance activity; the semantic and deterministic local foundation is now in
place.
