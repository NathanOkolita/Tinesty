# Gate 3 — Transport route protection

Date: 2026-12-12
Rules version: `transport-local-15`

## Completed boundary

- Merchant and Dynasty players may protect cells on their own completed routes.
- Each ordinary protected cell costs $500 fictional cash and one of the six
  development moves available during the turn.
- Declared bridge spans remain atomic: every occupied bridge cell is protected
  together, or no part of the bridge changes.
- Partial protection is represented explicitly and remains distinct from the
  full-route immunity that later acquisition work will enforce.
- The portrait board marks protected cells independently from ownership color,
  route summaries show partial or complete protection, and route inspection
  exposes only legal, affordable protection actions.
- The latest protection draft can be undone with its exact cash, development
  moves, and cell state restored.
- Strict committed-event replay derives protection from history and rejects
  modified costs, cells, ownership, preset access, or allowance use.
- The shared Go/TypeScript configuration fixture now includes the protection
  price and pins `transport-local-15`.

## Verification

- 299 TypeScript tests pass, including protection access, exact costs, undo,
  and replay-tamper coverage.
- Web lint passes.
- The 19-route production build passes.
- The complete Go test suite passes.
- `git diff --check` passes.

No dependency, native device, API deployment, AWS resource, publication, or
real-money behavior changed.

## Next boundary

Continue Phase 1 development/recovery and facility lifecycle work before
hostile acquisitions consume protection state.
