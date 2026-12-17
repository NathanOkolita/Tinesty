# Gate 3 Transport turn review and results

Date: 2026-12-12

This checkpoint advances the decision-free Phase 1 interaction boundary
without changing Transport rules version `transport-local-29`.

## Implemented

- A human no longer commits a turn directly from the gameplay controls.
- Review shows every public action recorded for that player and turn, or an
  explicit legal-pass message when no action was taken.
- Review shows unused normal construction and development allowances plus the
  projected next-turn net income after revenue, food, overflow, and
  maintenance.
- The player may return to the board to continue editing reversible work or
  explicitly confirm the turn.
- Computer players continue through the shared deterministic AI advancement
  contract and do not receive a redundant human confirmation.
- Final results preserve board inspection and add connected towns, route and
  facility counts, cards used, and cash/tile/material/route/facility/gross
  fictional-wealth detail for every player.
- A separate event-derived activity projection reports road/rail/shipping mix,
  cumulative income, maintenance, development spend, materials produced,
  materials purchased/sold, and cards used without reading private live hands.
- The board now has one selected public-information overlay at a time:
  ownership, infrastructure type, town connection count, exact committed route
  profitability, distribution-center coverage, resources, development level,
  or protection. Resource/development/protection choices appear only in presets
  that support them.
- Route profitability reuses the engine's exported road/rail/shipping economy
  projection rather than duplicating formulas in presentation code.
- In-game private-card and contextual-rules copy now matches the v29 engine:
  Rapid/Major Construction is presented as playable, while only unresolved
  hostile effects remain labeled unavailable.

## Verification

- All 361 TypeScript tests pass, including the public activity-result projection.
- Web lint and the 19-route production build pass after the UI changes.
- Focused Transport Merchant acceptance passes in portrait phone and portrait
  tablet viewports, including overlay switching and turn-review return.
- `git diff --check` passes.

No gameplay formula, dependency, native/device state, API, AWS resource,
deployment, publication, or real-money feature changed.

## Remaining boundary

The remaining Phase 1 local blockers are the unresolved hostile acquisition and
defense lifecycle/card timing decisions (OPEN-09/10) and final map/tutorial/
asset approval (OPEN-15). Online authority and progression remain later phases.
