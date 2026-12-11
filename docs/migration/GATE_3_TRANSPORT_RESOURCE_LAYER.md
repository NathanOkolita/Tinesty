# Gate 3: Transport resource layer

Date: 2026-12-11

## Outcome

Transport Tinesty now generates and persists the approved visible terrain-
resource layer before starting-village selection. Every land cell independently
draws from the resource stream using the approved target thresholds:

- wood: 30%;
- stone: 30%;
- iron: 15%; and
- food: 25%.

There is no clustering or starting-position balancing. Water is always food and
does not consume a resource-stream draw. Generation changes only the resource
stream; setup order, cards, map selection, and future AI streams are unchanged.
Saved setup validation enforces one valid resource per cell and water/food
consistency.

Map validation now also requires port eligibility to exactly match orthogonal
water adjacency. This follows the approved port definition without authoring or
approving any launch map. TypeScript and Go read one shared boundary fixture for
the resource thresholds.

## Boundaries

The layer is data only. Production, storage, food-to-cash conversion, route
capacity, and economy collection depend on later route/economy milestones and
are not implemented here. Final map names/layouts remain OPEN-15, and route
identity remains OPEN-01; the player-facing setup therefore remains a
foundation preview rather than a playable Transport match.

## Verification

- 183 TypeScript tests pass.
- Focused Transport lint passes.
- The 19-route production web build passes.
- Focused Go Transport tests pass with the shared threshold fixture.
- No dependency, final map content, gameplay economy, device, API endpoint,
  AWS, publication, deployment, resource, or cost changed.

