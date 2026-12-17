# Gate 3 Transport layered-infrastructure architecture

Date: 2026-12-12

## Outcome

Transport now has a coordinated TypeScript/Go foundation for physical
infrastructure that does not weaken permanent logical route identity. Ordinary
road play remains single-layer. Explicit competitor crossings can represent
two independent perpendicular land layers, and per-cell mode records can
represent progressive road-to-rail conversion without creating an accidental
mixed-mode junction.

This is architecture, not a claim that crossing, rail, or shipping gameplay is
available. The playable rules version remains `transport-local-6`.

## Changed contracts

- Added independent TypeScript and Go physical-infrastructure projections.
- Added strict crossing and progressive cell-mode validation.
- Added a shared cross-language golden projection fixture.
- Routed construction, bridges, committed replay validation, and board
  geometry through the projection.
- Added approved competitor-crossing cost constants to the existing shared
  TypeScript/Go setup configuration fixture.

No save, event, database, API, dependency, or rules-version contract changed.

## Verification

- `npm run test:words -w @tinesty/web`: 272 passing tests.
- `go test ./...`: complete passing Go suite.
- Repository lint passes.
- The 19-route production web build passes.
- Focused Transport Merchant production-export acceptance passes in portrait
  phone and tablet viewports: 2 scenarios.

## Boundaries and blockers

Playable competitor crossing still requires an eligibility/action/payment/
replay/UI slice. Rail needs a versioned conversion action and persisted
cell-mode records. Shipping remains port-bound and separate. OPEN-03 and
OPEN-05 still block recurring town/resource economy; scoring, endgame, and
computer play remain outside this architecture slice.

## Resources, cost, and rollback

No native build, device, API deployment, AWS action, publication, external
resource, or cost occurred. Rollback is source-only as described in
`docs/architecture/TRANSPORT_ENGINE.md`; there is no data migration to reverse.
