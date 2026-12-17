# Gate 3 Transport town-route facility boundary

Date: 2026-12-12

## Outcome

Transport distribution-center construction now fails closed unless the
supporting route is operational and has two town endpoints. Operational
DC-to-town branches remain valid independent route assets, but cannot
recursively support another distribution center.

This implements the accepted recommendation for the last ambiguous facility
ancestry case. It preserves the existing rule that a center permanently uses
the two original towns of its supporting route for revenue, shared access, and
resource accounting instead of inventing recursive ancestry economics.

## Verification

- Focused facility suite: 8 passing tests.
- Regression coverage proves an operational DC-to-town branch is absent from
  the distribution-center construction options.
- The immediately preceding consolidated checkpoint remains 352 TypeScript
  tests, lint, the 19-route production build, Go tests/vet, and the unified
  local-game simulator. No dependency, native, API, AWS, deployment, or cost
  changed in this boundary.
