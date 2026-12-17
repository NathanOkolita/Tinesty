# Gate 3 — Transport scoring and configured-round endgame

Date: 2026-12-12
Rules version: `transport-local-16`

## Completed boundary

- Current scoring is deterministic for both approved victory settings.
- Network scoring counts the starting village plus unique towns served by the
  player's operational owned and directly shared routes.
- Gross wealth counts fictional cash, unused generic tiles, stored materials,
  current route assets, and independently owned facilities exactly once.
- Route standard basis is reconstructed from committed generic tiles,
  construction surcharges, development, material investment, and protection.
  Operational routes use the approved 150% asset multiplier; unfinished routes
  use 50%.
- Basic centers and their terminal/hub upgrades use their complete standard
  cash/material basis and the approved 150% facility multiplier.
- Current standings are visible during play using the selected victory metric.
- A configured 15, 25, 40, or 60 round limit now finishes only after a complete
  table rotation, so every player receives equal scheduled turns.
- Completion collects no extra income, preserves exact ties as shared wins,
  stores a completed save, and renders an ordered portrait results panel.
- Unlimited games remain active until the separate natural-endgame boundary is
  implemented.

## Verification

- 303 TypeScript tests pass, including standard-basis valuation, facility and
  gross-wealth accounting, network scoring, exact ties, and equal-turn cap
  completion.
- Web lint passes.
- The 19-route production build passes.
- The complete Go test suite and `go vet` pass.
- Focused Transport acceptance passes on portrait phone and tablet projects.
- `git diff --check` passes.

No dependency, native device, API deployment, AWS resource, publication, or
real-money behavior changed.

## Next boundary

Implement natural tile-bank/town endgame triggers and the approved countdown,
then complete final settlement dependencies such as facility decommissioning
and pending interaction cleanup.
