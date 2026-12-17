# Transport Tinesty engine architecture

Status: implemented foundation and playable competitor crossings, 2026-12-12

This document defines the current architectural boundary for Transport
Tinesty. The approved gameplay rules remain authoritative in
`docs/games/TRANSPORT_TINESTY.md`; this document explains how the engine
represents those rules without prematurely implementing unresolved interaction
or computer-play behavior.

## Logical routes and physical infrastructure

A logical route is a permanent game asset. Its identity, owner, mode, endpoint
relationship, status, and lineage are represented by `TransportRouteRecord` in
TypeScript and `RouteRecord` in Go. Joining, severing, branching, and later
reconnection must preserve that identity model.

Physical infrastructure is a derived board projection. Each occupied cell is
indexed to one or more physical layers containing the logical route ID, owner,
effective cell mode, connection directions, and crossing role. This projection
is implemented independently in:

- `apps/web/src/games/transport/infrastructure.ts`
- `apps/api/internal/games/transport/infrastructure.go`

Ordinary cells contain exactly one layer. Multiple logical routes may occupy a
cell only when an explicit approved relationship accounts for every layer.
Coincident coordinates never imply connectivity by themselves.

## Competitor crossings

A competitor crossing record names its cell, under-route, and over-route. The
projection accepts it only when exactly two different-owner land routes occupy
the cell as straight, perpendicular layers. The layers retain independent
route IDs and do not merge, branch, transfer ownership, or share revenue.

The approved construction contract is represented in the shared TypeScript and
Go configuration: two route tiles, two placements, $500 fictional cash, two
stone, and two iron. `transport-local-7` exposes this as an atomic action between
two open ends of the active player's unfinished same-mode land routes on
opposite sides of the competitor route. Eligibility, payment, lineage, route
joining, rendering, strict committed-event replay, and draft undo are all
implemented. The two owners' networks remain independent.

## Progressive road-to-rail conversion

A cell-mode record overrides an occupied road cell to rail while preserving its
logical route ID. `transport-local-9` persists those records and an exact
conversion event for completed owned routes. Ordinary land cells convert one at
a time; every occupied cell in a declared bridge span converts atomically. The
action charges per cell, consumes one of six development moves per cell, is
strictly replayed, and can be undone only while it remains the latest draft
action. Duplicate, phantom, shipping, already-converted, unoccupied, and
unaffordable overrides fail validation.

Physical cell mode and operational route mode are intentionally different.
Partial conversion is rendered but retains road economics. Revenue, endpoint
production, and maintenance switch to the approved rail values only when every
physical route cell has an explicit rail record. Limiting conversion to
operational routes keeps cell-mode lineage stable until future severing and
reconnection commands define their own migration rules.

## Shipping and bridge layers

Port-to-port shipping is active in `transport-local-12` as a separate water-only
route mode. It cannot receive a road/rail cell-mode override. Minor-shipping
economy is derived from operational shipping routes.

An explicit two-layer record is required when a declared land bridge crosses a
straight perpendicular shipping lane. The shipping layer is under, the bridge
layer is over, no connection is inferred, and no extra fee is charged. The
declared bridge axis remains part of the crossing record while an unfinished
bridge route has only one connected approach.

## Direct rail construction

Direct rail construction is active in `transport-local-12`. A directly built
rail route uses `mode: rail` for every physical cell and therefore receives
rail economics immediately. This remains distinct from a road route's
progressive per-cell overrides. Mixed road/rail adjacency is legal only at a
town or future distribution center. A direct railway bridge adds the rail
requirements to the ordinary atomic bridge requirements.

## Validation and parity

Both implementations reject duplicate route identities, unaccounted shared
occupancy, invalid crossing identities, same-owner or parallel crossings,
more than two layers, and invalid cell-mode overrides. They consume the shared
golden fixture at
`apps/api/internal/games/transport/testdata/infrastructure_projection.json`.
The fixture proves deterministic layer order, connection directions, route
identity, effective mode, and crossing roles across TypeScript and Go.

Current construction, bridge, competitor-crossing, replay, and board-rendering code uses the
projection instead of independently reconstructing route occupancy. This keeps
the one-layer road loop unchanged while providing one controlled extension
point for rail, shipping, and crossings.

## Persistence and migration boundary

`transport-local-27` retains the earlier crossing, milestone, income, rail
conversion, shipping, and direct-rail contracts and adds independently owned
basic distribution-center events to the local
save/replay contract. Strict replay reconstructs both logical
routes, the surviving lineage, costs, inventory, materials, placement and development allowances,
and physical layers; it never infers a crossing from overlapping coordinates.

Computer play is an adapter over this same engine, not a parallel state
machine. The policy receives only the validated public snapshot, returns one
ordinary engine command per presentation step, and uses stable action keys so
automatic delay and **Play now** cannot both commit the same step. Opponent ID
and difficulty are strict player metadata; policy code cannot mutate resources,
costs, allowances, routes, or replay events directly.

The card deck is a private authoritative projection derived at setup from the
domain-separated card stream. The immutable full order plus draw count makes
draw replay deterministic without exposing the remaining order in public UI.
Held records contain only stable instance ID and draw turn; definitions live in
the shared catalog fixture. Conservation spans undrawn, held, and retired
zones. Timed and hostile effect state remains absent until each effect's command
and expiry semantics are implemented.

Immediate non-hostile card commands reuse the existing independent cell-mode
and protection projections. Their events name the physical card, route, and
exact affected cells; replay derives those cells from the pre-event projection
and rejects a partial or substituted target. Retirement and the regular-card
allowance commit atomically with the projection, while the primary action and
ordinary development allowance remain independent.

Production Boom uses an explicit active-effect projection keyed by its physical
retired card. Income calculation multiplies terrain production only;
availability collection then decrements each effect owned by that player.
Strict replay rebuilds the active list before calculating income, compares
every recorded income field, and performs the same decrement. This keeps
collection duration independent from wall time, passive UI time, and other
players' turns.

Competitor-overpass recovery uses the same topology planner as ordinary cell
recovery, but quotes the crossing event's two invested tiles and two placement
allowances. Removing the over route's crossing cell also removes the explicit
layer relationship; the under route is neither remapped nor removed. The under
cell remains guarded while an overpass record references it.

Construction Subsidy is an explicit active-effect projection keyed by retired
physical card. Every qualifying command derives its current fictional cash
charge from the same multiplicative helper; strict replay derives the charge
from the pre-event active-effect set. Turn commitment decrements only the
current owner's effects. Event cash remains actual spend for recovery, while
the scoring projection independently reconstructs immutable configured standard
cost so discounts and free card investment never lower asset value.

Facility state is separate from route state. A basic center references one
supporting operational land route and one of its physical cells, but retains its
own stable identity, owner, tier, creation sequence, and shared-resource
availability counter. Strict replay reconstructs direct network access through
shared endpoint towns, exact costs, primary-action use, lifetime allowances,
storage, facility and shared revenue, every-other-availability production, and
counter changes. This separation preserves future route-ownership changes
without transferring or recreating the facility.

Facility junction routes are explicit child route records rather than inferred
graph paths. Their DC endpoint references the stable facility identity, their
parent references the supporting route, and their other endpoint must be a
town. Economy calculation uses the branch's destination plus the supporting
route's pinned town endpoints and applies the branch's own mode and maintenance.
The facility multiplier is evaluated once per explicit qualifying route, while
the direct shared-access payment remains restricted to the supporting route.
Terminal and hub upgrades mutate only the facility tier; replay validates the
exact tier transition, cash/material recipe, development moves, storage, and
income multiplier.

Facility decommissioning is explicit state on the independently owned facility.
An unshared removal settles immediately; shared operational use pins an
irrevocable notice and removal round. Pending facilities continue contributing
their existing economics but are excluded from new branch origins and tier
upgrades. Round-boundary or earlier final-scoring settlement records a separate
automatic event, returns the approved actual-investment share, converts routes
that depended on the removed DC endpoint into retained fragments, and
recalculates storage and deterministic overflow. Replay derives both the notice
and settlement instead of trusting serialized facility state.

Protection is an independent per-route-cell projection rather than a route-mode
mutation. This preserves partial protection, atomic bridge structures, later
route upgrades, and future ownership transfer without conflating operational
transport type with takeover immunity. Strict replay reconstructs the projection
and validates cost, ownership, preset access, and development allowances.

Dynasty development level is a second independent per-route-cell projection.
Base level one is implicit; committed events materialize levels two and three.
Bridge spans are one atomic structure, while ordinary cells develop separately.
Rail conversion changes only mode and therefore preserves level. Income derives
the lowest common level across a completed route, then applies the matching
road, rail, or shipping revenue, resource, and maintenance tuple. Strict replay
validates the prior and next level, effective cell mode, ownership, preset,
cash, materials, development moves, and final projection.

Scoring is a pure projection over committed state and events. Standard asset
basis is deliberately separate from actual-cost recovery: it counts current
retained generic tiles, configured construction/development/material investment
and protection once, then applies the approved completed/unfinished multiplier.
Recovery uses a separate event ledger, aggregates eligible actual investment by
the selected structure, and remaps route identities and per-cell projections
through a pure deterministic topology plan shared by the command and strict
replay. Configured-cap completion is derived from committed equal-turn history
and stores no extra post-final-turn income event.
There is no database migration. Under the approved preview-data retirement
policy, older preview saves remain preserved but fail closed instead
of being silently normalized.

The setup resource layer also uses an exact deterministic land quota: 30 percent
wood, 30 percent stone, 15 percent iron, and 25 percent food. Largest-remainder
allocation establishes exact counts and the isolated resource stream shuffles
the fixed bag. TypeScript and Go share quota fixtures.

Turn availability is also an explicit replay boundary. The event records route
revenue, per-cell maintenance, terrain production, food conversion, and automatic
overflow settlement, while strict validation recomputes every field from the
pinned map, resource layer, routes, and storage capacity.

## Local public-trade projection

Public offers are explicit versioned records with an owner, creation turn, and
two cash/material bundles. Creation transfers the offered bundle from the
owner's spendable balance into escrow. Modification first releases the old
bundle and atomically reserves the replacement; withdrawal releases it; and
acceptance applies both bundles to both participants in one validated command.
The strict event replay independently reconstructs every offer version,
spendable balance, storage total, and settlement. Completed state is invalid
while any offer remains, so final-turn settlement releases all remaining
escrow before scoring. Scoring adds escrow back exactly once without making it
spendable.

Computer trading is a policy adapter over these same commands. It receives no
extra command, asset, or allowance and handles one visible trade micro-action
per turn before returning to ordinary construction/economy policy.

## Rollback

There is no persistent-data migration. Source rollback may remove the latest
preview action/event/UI changes and return the rules version to the prior
preview contract; any newer local preview save must then remain preserved and fail closed. No player data needs
conversion, and no cloud resource or external service requires rollback.
