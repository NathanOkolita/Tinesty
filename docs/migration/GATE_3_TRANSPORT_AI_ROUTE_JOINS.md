# Gate 3 Transport AI route joins

Date: 2026-12-12

## Implemented boundary

- Transport computer players now intentionally select an eligible join between
  two unfinished routes through the same construction commands available to a
  human player.
- Road, direct-rail, and shipping choices rank a legal join ahead of an
  ordinary extension while retaining the existing deterministic fallback by
  difficulty.
- Join eligibility now shares the route record's endpoint invariant: an
  operational route must connect different endpoints and at least one endpoint
  must be a town. Two distribution-center branches cannot be joined into an
  invalid DC-to-DC route.
- Join eligibility also rejects combined geometry that would give an ordinary
  cell more than two physical connections. This closes an incidental-adjacency
  case found by the completed-game simulator.
- Ordinary extensions now account for a newly reached destination endpoint
  before being offered. This prevents a DC-origin U-turn from completing into
  a three-way ordinary cell. Persisted construction coordinates contain only
  normalized x/y values even when a UI or AI passes a richer option object.
- No new rule, save version, dependency, service, native package, or online
  behavior was introduced.

## Verification

- Focused Transport construction and AI tests: 28 passing.
- Complete TypeScript suite: 347 passing.
- Complete local-game simulator: 27 Run Down, 27 Busted, 9 Investment Tinesty,
  9 bounded Frustration runs, 36 Transport map previews, and 12 completed
  Transport computer games with zero engine failures.
- Repository lint passes.
- The 19-route production web build passes.
- Complete Go tests and vet pass.
- `git diff --check` passes.

## Remaining boundary

This is deterministic legal-action competence, not launch-strength AI. Strategy
calibration, endgame voting, direct repositioning, unresolved card effects,
final map/content approval, and online authority remain separate work.
