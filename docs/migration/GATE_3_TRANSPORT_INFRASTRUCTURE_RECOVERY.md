# Gate 3 Transport infrastructure recovery

Date: 2026-12-12

## Outcome

Transport rules version `transport-local-19` implements voluntary recovery of
owned road, rail, and shipping infrastructure during local play. A player may
recover one ordinary occupied cell or one complete declared river bridge as a
construction primary action. Each occupied cell consumes one of the six turn
construction placements and returns its generic physical route tile.

Eligible actual rail, shipping, conversion, crossing, and infrastructure-tier
cash/material investment is aggregated per recovered structure and returned at
50 percent, with material units floored after aggregation. Placement fees,
protection spend, operating expenses, and free assets are not refunded. The
owner's later bridge clarification controls: a recovered declared river bridge
returns its physical tiles but no bridge cash or materials.

Removing the destination end of an operational route makes the surviving route
unfinished. Removing an interior cell preserves the component containing the
original origin connection under the original route identity; every other
component becomes an owned, nonoperational, half-value child fragment. Further
fragment recovery is supported deterministically. Cell modes, infrastructure
levels, protection, crossing references, material storage, live scoring, and
board occupancy are remapped from the resulting topology rather than left on
removed cells. A distribution-center support cell remains unavailable while
the facility exists. Competitor crossings remain excluded until their own
two-layer atomic recovery action is implemented.

Recovered route tiles may temporarily exceed the hand cap, but the existing
turn-submission guard requires the player to resolve overflow before ending the
turn. Recovered materials that exceed recomputed storage are sold through the
existing deterministic overflow rule. Route-tile resale remains unavailable
after endgame begins.

## Integrity boundary

The committed `route-structure-dismantled` event records the selected structure,
placement use, physical inventory, actual recovery proceeds, and overflow sale.
Strict replay independently reconstructs the eligible quote, route components,
fragment identities, board projections, storage, and proceeds, and rejects a
forged event or final state. Standard asset scoring now follows only retained
physical cells and retained development instead of continuing to count removed
investment.

## Player experience

Tapping an owned route exposes every legal ordinary-cell or atomic-bridge
recovery option with the exact tiles, cash, materials, and placement allowance
before confirmation. Unavailable structures explain the blocking rule. The
action receives a destructive confirmation and a readable turn-history entry.

## Verification

- 318 TypeScript tests pass, including route-end recovery, deterministic route
  splitting, retained asset basis, replay tamper rejection, exact rail/shipping
  refunds, placement blocking, and nonrefundable atomic bridge recovery.
- Web lint passes.
- The 19-route static production build and TypeScript check pass.
- The complete Go test suite and `go vet ./...` pass with shared rules version
  `transport-local-19`.
- Four focused Transport portrait Playwright scenarios pass on phone and tablet.
- `git diff --check` passes.

No dependency, native/device, API, AWS, publication, deployment, resource, or
cost changed.

## Rollback

Remove the dismantling command, recovery projection/event/UI, and v19 tests;
restore the prior standard-basis calculation and rules version 18 in TypeScript,
Go, and the shared fixture. Existing v19 preview saves remain preserved and fail
closed under the older validator. No database or cloud rollback is required.

## Next Transport boundary

Continue with facility decommissioning and its three-round shared-use notice.
Competitor-crossing recovery and direct unfinished-route repositioning remain
separate atomic actions; the latter still requires the exact terrain-fee rule
tracked in the Transport open decisions.
