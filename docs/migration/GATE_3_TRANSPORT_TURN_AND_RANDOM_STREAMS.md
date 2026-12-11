# Gate 3: Transport turn skeleton and random streams

Date: 2026-12-11

## Outcome

Transport Tinesty now has the first topology-independent P1.04 turn skeleton:

- the reversed starting-village order remains the fixed gameplay order;
- current player, turn number, and round number advance deterministically;
- passing/using fewer than the maximum actions is supported;
- every submitted turn records a committed event;
- the approved primary, construction, development, tile-buy, tile-sell,
  material-buy, and regular-card allowance counters reset each turn; and
- temporary route-tile overflow above the hand cap blocks turn submission.

The serialized validator checks the event sequence against turn/round/current-
player state, so reordered, skipped, or duplicated committed turns fail closed.
The first independent inventory actions are also implemented. A current player
may buy generic route tiles for $500 each and sell them for $250 each, with
separate three-per-turn limits, sufficient-cash/bank/hand checks, immutable
events, and exact fictional-cash deltas. Validation replays those events and
requires current cash, player hands, bank supply, and current-turn allowance
counters to match. No construction command exists yet; the remaining allowance
counters are the boundary future P1.05 actions must consume.

Transport randomization is now domain-separated into setup, resource, card,
map, and AI streams. Drawing from one stream leaves every other stream byte-for-
byte unchanged. TypeScript and Go consume one shared golden fixture and produce
the same initial states, first bounded draws, and resulting states. Reloading or
adding a resource draw therefore cannot perturb future cards or setup order.

## Boundaries

No map, route, bridge, economy, card deck, or AI decision was invented. Match
start remains disabled: approved launch maps are OPEN-15 and route
identity/topology is OPEN-01. Topology-independent P1.04 inventory purchase and
sale were completed in the later checkpoint recorded in this document's
handoff trail. Further draft/commit mechanics must not cross unresolved OPEN-04,
and route gameplay must not begin before OPEN-01 and OPEN-15 are resolved.

## Verification

- 182 TypeScript tests pass.
- Focused Transport lint passes.
- The 19-route production web build passes.
- The complete Go suite passes.
- No dependency, player-facing rule, map content, device, API endpoint, AWS,
  publication, deployment, resource, or cost changed.
