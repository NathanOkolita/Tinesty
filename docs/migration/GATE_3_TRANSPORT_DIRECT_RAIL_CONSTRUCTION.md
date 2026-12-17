# Gate 3 Transport direct rail construction

Date: 2026-12-12

## Completed boundary

Rules version `transport-local-12` adds direct railway construction while
preserving progressive road-to-rail conversion.

- Rail is a distinct land route mode. It may begin at an accessible town,
  extend orthogonally, complete at a town, and explicitly join two unfinished
  rail paths. It cannot silently join a road or shipping path.
- Each rail cell consumes one generic route tile, one construction placement,
  and $500 fictional cash. Merchant and Dynasty also consume two stone and two
  iron. Placements four through six add the ordinary $500 placement fee.
- A directly built rail route immediately receives single-track economics:
  double ordinary route revenue, triple endpoint resource production, and $75
  maintenance per occupied cell.
- A direct railway bridge atomically pays both the normal bridge requirements
  and the applicable rail construction cash/material requirements per occupied
  water cell, as approved by the owner.
- Direct rail construction participates in permanent destination milestones,
  strict event replay, inventory/material accounting, explicit ambiguity,
  history, board inspection, save/resume, and exact latest-draft undo.
- The portrait construction selector now exposes Road, Rail, and Shipping as
  separate modes and hides unaffordable direct-rail cells until the required
  fictional cash/materials are available.

## Verification

- 65 focused Transport TypeScript tests pass.
- The complete web suite passes with 291 tests; lint and the 19-route
  production build pass.
- Complete Go tests and `go vet ./...` pass with the shared v12 configuration.
- Focused portrait phone/tablet browser acceptance passes and includes direct
  Merchant rail construction, material consumption, and route inspection.

## Scope and rollback

No dependency, native application, device, API, AWS resource, deployment, or
external cost changed. Older Transport preview saves remain preserved and fail
closed. Rollback requires removing the rail placement event/UI and returning
the rules version to v11; no data conversion is authorized.

Facilities, protection, cards, acquisitions/public trading, route
removal/repositioning, final scoring/endgame, deterministic computer actions,
tutorials, and final candidate-map approval remain.
