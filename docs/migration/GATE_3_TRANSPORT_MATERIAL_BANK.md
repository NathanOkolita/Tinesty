# Gate 3 Transport bounded material bank

Date: 2026-12-12

Status: implemented and locally verified

## Outcome

Rules version `transport-local-6` implements the explicitly priced material
bank actions independently from unresolved recurring economy.

- Merchant and Dynasty players buy wood, stone, or iron for $250 fictional
  currency per unit.
- Purchases share the approved 24-unit per-turn limit and cannot exceed current
  storage or available cash.
- Storage starts at 24 and is derived as 12 additional units per operational
  owned route; route completion, merge, and draft undo recalculate it.
- Held materials sell voluntarily for $125 per unit without a per-turn sale cap.
- Pioneer rejects material actions because that preset omits resources.
- Strict replay validates preset, material kind, positive quantities, purchase
  allowance, route-derived storage, material conservation, and cash
  conservation.
- The portrait UI keeps trading in a collapsible material panel and explains
  that trading closes the previous construction undo boundary.
- Merchant and Dynasty river bridges can now be funded and constructed using
  the already enforced two stone plus two iron per water cell.

## Preserved boundary

This does not implement terrain production, town rewards, food conversion,
automatic overflow sales, recurring revenue or
maintenance. Those remain behind OPEN-03 and OPEN-05. No balancing value or
fallback rule was invented.

## Verification

- Full TypeScript suite: 261 passed, 0 failed.
- Complete Go suite: passed.
- Focused tests cover Pioneer rejection, purchase caps, route-derived storage,
  sale proceeds, funded Merchant bridge construction, conservation, strict
  replay, and rejection of forged material balances, storage, and events.
- Four production-export Playwright scenarios pass across portrait phone and
  tablet: candidate start/leave/resume plus the complete two-human Merchant
  village-selection and material-purchase flow.
- Repository lint and the 19-route production web build pass.
- No dependency, device, deployment, publication, AWS, or billable action ran.

## Rollback

Revert material events/commands, replay accounting, UI, guide content and tests
together. Return TypeScript, Go, and the shared fixture from
`transport-local-6` to `transport-local-5`. Strict versioning rejects local-6
preview saves rather than converting them silently.
