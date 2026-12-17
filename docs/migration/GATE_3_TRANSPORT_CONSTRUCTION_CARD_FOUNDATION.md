# Gate 3 Transport construction-card foundation

Date: 2026-12-12

## Outcome

The Rapid/Major Construction integration now has one pure validated allowance
model shared by the upcoming command and replay layers.

- Rapid Construction grants exactly six placements.
- Major Construction grants exactly nine placements.
- Consumption is atomic and cannot exceed the card allowance.
- Once card placements complete an operational route, later placements cannot
  erase that requirement's satisfaction.
- Turn submission fails closed until a played construction card has completed
  at least one operational route.

This is a foundation boundary, not a playable-effect completion claim. Route,
rail, shipping, bridge, crossing, strict replay, UI, and AI integration remain
the next implementation slice.

## Verification

- Complete TypeScript suite: 355 passing tests.
- Repository lint passes.
- Focused construction-card/facility suite: 11 passing tests.
- `git diff --check` passes.

No dependency, native/device, API, AWS, deployment, publication, resource, or
cost changed.
