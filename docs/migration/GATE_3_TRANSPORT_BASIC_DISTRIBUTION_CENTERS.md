# Gate 3 Transport basic distribution centers

Date: 2026-12-12

## Outcome

Transport rules version `transport-local-13` adds the approved basic
distribution-center loop to local portrait play. This boundary preserves every
existing Tinesty game and does not deploy or modify any native device, API, or
cloud resource.

## Implemented rules

- Each player has two lifetime distribution-center construction allowances.
- A basic center consumes the turn's primary action and costs $2,000 fictional
  cash. Merchant and Dynasty also spend four each of wood, stone, and iron.
- A center may occupy a completed owned road or railway. A competitor route is
  eligible only when one of the builder's completed land routes shares an
  endpoint town with it; arbitrary proximity is not direct access.
- Shipping and unfinished routes cannot support a center. One route supports at
  most one center.
- Facility identity and ownership are independent from the supporting route.
- A center adds 24 material-storage units and a second copy of the underlying
  operational route's revenue without adding route maintenance.
- A center on another player's route additionally earns 50 percent of that
  route's revenue. Its terrain resources are collected on the first eligible
  availability and every other eligible availability thereafter.
- The every-other-availability counter is persisted per shared facility and is
  replayed independently of turn number or current route ownership.

## Deterministic boundary

The committed facility event records identity, owner, supporting route, board
cell, creation sequence, exact costs, tier, and shared-resource counter. Strict
replay reconstructs affordability, direct access, lifetime allowances, primary
action use, cash, materials, storage, facility income, shared income, resource
collection, and counter transitions. Cost or state tampering fails closed.

The Go/TypeScript setup fixture now pins the same facility costs and
`transport-local-13` rules version. No database migration is required under the
approved preview-save retirement policy; an older Transport preview remains
preserved and fails closed.

## Player-facing behavior

The local board now offers Road, Rail, Shipping, and Distribution center modes.
Eligible operational route cells are highlighted, construction requires a
confirmation, and a built center remains marked `DC` on its supporting route.
Player summaries show owned centers and lifetime allowances. Game details show
facility owner, supporting route, board cell, and the shared-resource counter.
The bundled rules describe both owned and direct competitor access.

## Verification

- Four focused distribution-center tests cover owned construction/economy,
  resource costs, direct competitor access/every-other-turn resources, and
  strict replay tamper rejection.
- The complete TypeScript suite passes with 295 tests.
- Web lint passes.
- The pinned Go Transport package tests and vet pass.
- The production build and focused portrait browser acceptance are recorded in
  the current implementation status after completion.

## Deferred boundaries

Distribution-center route branching, facility upgrades, protection, route
removal/repositioning, cards, acquisitions, public trading, final scoring,
endgame, and deterministic computer turns remain later approved work.
