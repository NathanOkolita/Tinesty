# Gate 3 Transport port shipping and bridge layers

Date: 2026-12-12

## Completed boundary

Rules version `transport-local-11` adds playable local port-to-port shipping and
the approved bridge-over-shipping exception without changing other Tinesty games.

- Shipping is a separate water-only route mode. It starts and ends at
  accessible port towns, has no offshore branch point, and never silently
  selects among multiple routes or ports.
- Each occupied water cell consumes one generic route tile, one construction
  placement, and $500 fictional cash. Merchant and Dynasty also consume two
  wood and two iron. Placements four through six retain the ordinary additional
  $500 fee.
- Two unfinished shipping paths may be joined explicitly. The oldest route
  identity survives and retains the absorbed lineage.
- Minor shipping earns 1.5 times ordinary route revenue, doubles endpoint
  resource production, and pays $50 maintenance per occupied cell.
- One-cell port-to-port routes complete in the same action. Ambiguous origin,
  destination, and route combinations are presented as explicit choices.
- A declared river bridge may cross an existing straight perpendicular
  shipping lane. The bridge pays only its normal requirements. The land and
  shipping layers remain independent, the crossing is explicit in persisted
  state, and undo removes only the bridge and its crossing record.
- Strict replay recalculates topology, costs, materials, rewards, income,
  layer axes, inventory, and undo boundaries rather than trusting a serialized
  result.

## Verification

- 62 focused Transport TypeScript tests pass.
- The shared Go configuration and physical projection use the same v11 rules
  version and accept only an explicit perpendicular land-bridge-over-shipping
  record.
- Complete Go tests and `go vet ./...` pass.
- The complete web suite passes with 288 tests, repository lint passes, and the
  19-route production build passes.
- The focused Transport Merchant production-export flow passes on portrait
  phone and portrait tablet Playwright projects.

## Safety and scope

This checkpoint creates no AWS resources, performs no deployment, installs no
native application, and incurs no external cost. Existing saved Transport
previews with earlier rules versions intentionally fail closed rather than being
silently migrated.

## Remaining local gameplay

Direct rail construction, facilities, protection, cards, acquisitions/public
trading, route removal/repositioning, final scoring/endgame, deterministic
computer actions, tutorials, and final candidate-map approval remain outside
this checkpoint.
