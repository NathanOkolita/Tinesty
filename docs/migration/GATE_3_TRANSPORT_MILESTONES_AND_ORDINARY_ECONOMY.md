# Gate 3 Transport milestones and ordinary economy

Date: 2026-12-12

## Scope

This decision-free slice implements the approved destination reward ledger and
ordinary turn-start economy. It advances the strict preview contract to
`transport-local-8`. Currency remains fictional and non-redeemable.

## Implementation

- A newly operational route awards only its destination's highest newly
  eligible connection milestone. The permanent town/milestone ledger prevents
  duplicate awards after later topology changes.
- Milestone cash is always awarded. Bonus route tiles are limited to current
  finite bank inventory and are never deferred.
- Construction-draft undo removes the exact cash, tiles, and ledger entry while
  restoring the bank and pre-construction routes.
- Turn availability is now an explicit committed event. Owned operational roads
  earn 10% of current endpoint town values and pay $25 per physical route cell.
- Merchant and Dynasty collect the eight-cell terrain vectors around both route
  endpoints. Board edges and adjacent towns provide no substitute production.
- Food converts immediately to $125 fictional cash per unit. Stored-material
  overflow sells for $62.50 per unit by reducing the largest inventory first
  with stable wood/stone/iron tie ordering.
- Strict replay independently recomputes all milestone, revenue, maintenance,
  production, conversion, overflow, cash, inventory, and material effects.
- The portrait game details, history, and local rules explain the live systems.

## Verification

- Focused route, crossing, domain, and presentation tests pass.
- `npm run test:words -w @tinesty/web`: 278 tests pass.
- Complete Go suite passes with the shared `transport-local-8` contract.
- Repository lint and the 19-route production build pass.
- The focused Transport Merchant production-export flow passes on portrait
  phone and tablet.

## Compatibility and rollback

No database schema changed. Earlier preview saves remain preserved and fail
closed. Rollback restores the prior rules contract and removes milestone/income
events and state; v8 saves must remain untouched and unreadable by the older
strict validator.

## Resource and cost impact

No dependency, native project, API, AWS resource, deployment, publication,
external service, or real cost changed.

## Next work

Progressive rail conversion and its operational bottleneck are next, followed
by shipping, facilities/shared access, protection and acquisitions, local
trading, complete scoring/endgame, and deterministic computer play.
