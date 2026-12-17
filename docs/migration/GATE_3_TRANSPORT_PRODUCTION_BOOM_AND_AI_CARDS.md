# Gate 3 Transport Production Boom and computer card play

Date: 2026-12-12

## Boundary completed

Transport rules version `transport-local-24` adds the approved Production Boom
effect without changing ordinary route revenue, facility revenue, maintenance,
or primary-action availability.

- A one-, two-, or three-collection card becomes active immediately when played
  and therefore first affects the owner's next availability collection.
- Every active boom doubles all terrain production, including material output,
  shared-access terrain production, capacity bonuses, and food converted to
  fictional cash. Multiple booms multiply as 2x, 4x, and 8x.
- Each physical effect decrements only when its owner collects. It expires after
  its configured number of collections, is public while active, and is rebuilt
  exactly from committed events during strict validation.
- The card is retired atomically, uses the regular-card allowance, preserves the
  primary action, and remains unavailable on the turn it was drawn.
- Deterministic local computer seats now play eligible Production Boom, Railway
  Conversion, and Route Security cards through the same validated commands used
  by human players. Difficulty changes deterministic route targeting only and
  grants no extra information or resources.

Rapid/Major Construction remains intentionally unimplemented because the
recovered OPEN-07 material still asks whether its independent placements pay
ordinary fourth-through-sixth placement fees. Hostile and lawyer timing remains
behind OPEN-09/10.

## Verification

- `npm run test:words --workspace @tinesty/web`: 332 passing tests.
- Repository web lint passes.
- The 19-route production static build passes.
- Complete Go tests and `go vet ./...` pass.
- `npm run verify:local-games --workspace @tinesty/web -- 3 100` completes 27
  Run Down, 27 Busted, 9 Investment Tinesty, 9 bounded Frustration runs, 36
  Transport map probes, and 12 completed Transport computer games with zero
  engine failures.

No dependency, native/device, API, AWS, publication, deployment, external
resource, or cost changed.

## Rollback

Remove the Production Boom state/event/command/UI and AI card policy, then
return the preview contract to `transport-local-23`. Existing v24 preview saves
must remain preserved and fail closed; they must not be silently normalized.
