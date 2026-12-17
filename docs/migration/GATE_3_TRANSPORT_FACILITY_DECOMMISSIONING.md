# Gate 3 Transport facility decommissioning

Date: 2026-12-12

## Outcome

Transport rules version `transport-local-20` implements voluntary distribution-
center decommissioning. Removing a center consumes its owner's primary action
and never restores either lifetime construction allowance.

An unshared center is removed immediately. A center on another player's
operational route, or one with an operational route using the center as an
endpoint, begins an irrevocable public three-round notice. Existing facility
income, shared access, storage, and connected-route benefits continue during
the notice. New branches and facility-tier upgrades are blocked. At the third
round boundary the engine removes the center automatically without consuming a
second action. If final scoring occurs first, the pending center is removed
before settlement.

Removal returns 50 percent of the center's actual accumulated basic, terminal,
and hub cash/material investment, with materials floored after aggregation.
The facility's supporting route remains intact. Routes whose endpoint was the
removed center remain owned physical infrastructure but become nonoperational,
half-value fragments. Storage and asset scores are recomputed, and recovered or
already stored materials above the new capacity use the existing deterministic
overflow sale. Construction allowances remain spent.

## Integrity and player experience

The event log distinguishes notice initiation, immediate removal, notice
expiry, and final-scoring acceleration. Strict replay reconstructs eligibility,
the notice rounds, actual-investment refund, route state, storage, overflow,
primary-action use, and automatic timing. Tampered saved state fails closed.

The portrait client exposes owned centers in a collapsible removal panel,
explains immediate versus noticed removal, previews exact recovery, confirms the
irreversible choice, displays active removal rounds, blocks upgrades, and adds
plain-language history entries.

## Verification

- 320 TypeScript tests pass, including immediate half-value recovery, lifetime-
  allowance retention, shared-center three-round notice, automatic expiry,
  blocked repeat scheduling/upgrades, strict round-trip replay, and all prior
  Transport behavior.
- Web lint and the 19-route static production build pass.
- The complete Go test suite and `go vet ./...` pass with shared rules version
  `transport-local-20`.
- Four focused portrait Transport Playwright scenarios pass on phone and tablet.
- `git diff --check` passes.

No dependency, native/device, API, AWS, publication, deployment, resource, or
cost changed.

## Rollback

Remove the facility notice/removal commands, state/event fields, UI, replay
branches, and v20 tests; restore rules version 19 in TypeScript, Go, and the
shared fixture. Existing v20 preview saves remain preserved and fail closed.
There is no database or cloud rollback.

## Next Transport boundary

Continue with the remaining atomic competitor-crossing recovery and direct
unfinished-route repositioning boundaries, then cards/acquisitions/public
trading and deterministic local computer turns in dependency order.
