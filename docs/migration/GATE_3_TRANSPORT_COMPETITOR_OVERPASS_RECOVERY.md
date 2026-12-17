# Gate 3 Transport competitor-overpass recovery

Date: 2026-12-12

## Boundary completed

Transport rules version `transport-local-25` completes the approved atomic
recovery path for a competitor crossing.

- Only the owner of the overpass may recover the crossing structure.
- The action removes the overpass cell and explicit crossing record together,
  returns the two generic route tiles invested in the crossing, and consumes
  the crossing's two construction placements.
- Fifty percent of eligible actual crossing cash and materials is returned with
  the existing per-structure flooring and storage-overflow rules.
- The underlying competitor route and its physical cell remain intact. Its
  owner cannot remove that supporting cell while the overpass still exists.
- Route identity, fragments, cell projections, cash, inventory, materials, and
  crossing removal are reconstructed by the existing strict recovery replay.
- The portrait recovery panel explains that an overpass is atomic and does not
  remove the route underneath it.

## Verification

- `npm run test:words --workspace @tinesty/web`: 333 passing tests.
- Repository web lint passes.
- Complete Go tests pass.
- Focused Pioneer and Merchant tests prove exact tile, placement, cash, material,
  layer, underlying-route, and serialized replay behavior.

The production build and unified simulator were green for v24 immediately
before this bounded recovery change and are rerun at the next consolidated
checkpoint. No dependency, native/device, API, AWS, publication, deployment,
external resource, or cost changed.

## Rollback

Restore crossing cells to the guarded recovery state and return the preview
contract to `transport-local-24`. Existing v25 preview saves remain preserved
and fail closed rather than being normalized.
