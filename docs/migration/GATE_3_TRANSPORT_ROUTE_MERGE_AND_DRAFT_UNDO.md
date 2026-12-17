# Gate 3 Transport route merge and draft undo

Date: 2026-12-12

Status: implemented and locally verified

## Outcome

Transport Tinesty rules version `transport-local-4` extends the first playable
road loop without inventing unresolved economy rules.

- A cell touching two eligible unfinished roads offers explicit choices to
  extend either road or join them. No merge occurs silently.
- A join is atomic. The oldest route identity survives, the absorbed identity
  remains in lineage, the two town endpoints become the operational route, and
  the absorbed route is removed from active state.
- Strict event replay validates ownership, unfinished source status, topology,
  the single connecting cell, endpoint conservation, lineage, route-tile
  conservation, and placement cost.
- The latest road placement in the current construction draft can be undone
  before a later inventory action or turn commitment. Undo restores the route
  tile, any paid-placement fee, the prior survivor snapshot, and any absorbed
  route snapshot.
- Board cells render connected north/east/south/west road segments so the
  network is readable in portrait instead of appearing as unrelated blocks.
- The shared searchable Rules library now includes a Transport guide limited to
  this actually playable boundary and clearly labels deferred systems.

## Preserved boundaries

- Candidate maps remain review content, not approved launch maps.
- Bridge and rail construction, route removal/repositioning, recurring
  income/resources, scoring/endgame, and computer play remain outside this
  slice.
- OPEN-03 and OPEN-05 still block recurring economy edge cases. No town reward,
  resource demand, or fallback settlement rule was guessed.
- Undo is a construction-draft affordance, not a rollback of committed turns or
  later inventory actions.
- Existing Tinesty games, save namespaces, authentication boundaries, and
  infrastructure are unchanged.

## Verification

All commands ran against the migrated Tinesty checkout inside its devcontainer.

- `npm run test:words --workspace @tinesty/web`: 254 passed, 0 failed.
- `npm run lint`: passed.
- `npm run build`: passed; all 19 static routes generated.
- `go test ./...`: passed for the complete API suite.
- No dependency, device, deployment, publication, AWS, or billable action ran.

## Rollback

Revert the `transport-local-4` event/validator changes, merge and undo commands,
merge-choice UI, and road-segment rendering together. Return both TypeScript
and Go rule versions plus the shared fixture to `transport-local-3`. Existing
`transport-local-3` saves then remain readable by that prior build; strict
versioning intentionally rejects `transport-local-4` saves rather than
silently normalizing them.
