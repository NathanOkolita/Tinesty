# Gate 3 Transport construction-card road and rail integration

Date: 2026-12-12

## Outcome

Rules version `transport-local-28` now persists and strictly replays an active
Rapid/Major Construction draft. Playing the card is irreversible, retires the
physical card, consumes the regular-card allowance, and preserves the normal
primary action.

Road and direct-rail commands can now explicitly use the card allowance. Those
placements consume only the independent 6/9-placement draft, pay no ordinary
placement surcharge, retain all mode costs, leave normal construction counters
untouched, and mark the card requirement complete only when their placement
makes a route operational. Latest-action undo restores every value, including
the unsatisfied completion requirement when the completing placement is undone.

Turn submission fails closed until the card-funded placements complete a route.
Shipping, bridge, crossing, UI, and AI integration remain the next v28 slice;
the effect is therefore not yet advertised as generally playable.

## Verification

- Complete TypeScript suite: 357 passing tests.
- Repository lint and the 19-route production build pass.
- Complete Go tests and vet pass with v28 configuration parity.
- Focused card and construction suites pass, including strict replay and undo.

No dependency, native/device, API endpoint, AWS, deployment, publication,
resource, or cost changed.
