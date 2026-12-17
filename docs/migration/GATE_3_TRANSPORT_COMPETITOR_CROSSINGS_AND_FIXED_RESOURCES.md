# Gate 3 Transport competitor crossings and fixed resources

Date: 2026-12-12

## Approved scope

The owner accepted the recommended Transport economy, milestone,
distribution-center, endgame, standard-valuation, and transaction-boundary
resolutions recorded in `docs/games/TRANSPORT_TINESTY.md`. This bounded slice
implements two decision-free foundations from that approval: playable
competitor crossings and exact randomized fixed resource quotas. It does not
implement rail, shipping, recurring economy, scoring, endgame, or AI.

## Implementation

- Advanced the strict local rules contract to `transport-local-7`.
- Added an atomic competitor-crossing action between two open ends of one
  player's unfinished same-mode land routes on opposite sides of a straight,
  perpendicular competitor land route.
- Kept the under and over networks independent. The oldest connecting route
  identity survives, the absorbed identity is retained in lineage, and the
  competitor route is unchanged.
- Enforced the approved cost of two route tiles, two construction placements,
  and $500 fictional cash. Merchant and Dynasty additionally consume two stone
  and two iron; Pioneer does not use materials.
- Added portrait eligibility highlights, a confirmation surface, readable
  history, two-layer board rendering, strict committed-event reconstruction,
  and exact latest-draft undo.
- Replaced independent resource probability assignment with a fixed land bag:
  30% wood, 30% stone, 15% iron, and 25% food. Largest-remainder allocation
  yields exact counts, then the isolated resource random stream shuffles the
  bag. Water remains food and is excluded from the land quota.
- Added shared TypeScript/Go quota cases and retained the coordinated physical
  infrastructure projection.

## Persistence and compatibility

Crossing records and crossing events are explicit in v7 local saves. Strict
validation replays all topology, lineage, cash, tile, material, and placement
effects. No database schema changed. Under the approved preview-data retirement
policy, v6 saves remain preserved and fail closed rather than being migrated or
silently normalized.

## Verification evidence

- `npm run test:words -w @tinesty/web`: 276 tests pass.
- `go test ./...`: complete Go suite passes.
- Dedicated coverage proves Pioneer crossing construction, independent layers,
  oldest-route lineage, replay, and undo; fail-closed insufficient inventory;
  and Merchant material enforcement and consumption.
- Shared quota fixtures and generated-map assertions prove exact deterministic
  30/30/15/25 allocation in TypeScript and Go.
- Repository lint and the 19-route production build pass.
- The focused Transport Merchant production-export flow passes on portrait
  phone and tablet.

## Resource, dependency, and cost impact

No dependency, native project, API, database schema, AWS resource, deployment,
publication, external service, or real cost changed. Currency remains fictional
and non-redeemable.

## Rollback

Revert the crossing action/event/UI and fixed-quota source changes and return
the contract to `transport-local-6`. Preserve any v7 preview saves and let the
older strict reader reject them. No database or cloud rollback is required.

## Next bounded work

Implement progressive road-to-rail conversion against the existing per-cell
mode projection, then ordinary production/storage/overflow economy using the
now-approved rules. Shipping remains a separate later route mode.
