# Gate 3 Transport Dynasty infrastructure tiers

Date: 2026-12-12

Transport rules version `transport-local-18` implements the approved advanced
road, rail, and shipping development for the Dynasty preset.

- Every paid step costs $500 and one development move per occupied cell.
- Road steps use four stone; rail uses two stone and two iron; shipping uses
  two wood and two iron per cell.
- A cell may advance more than one level in a turn when the six-move limit and
  inventory permit it.
- Declared bridge spans upgrade atomically. Partial bridge tiers are rejected.
- Rail conversion preserves the cell's development level.
- Completed-route economics use the lowest common level across the route.
- Highway/superhighway, double/multi-track rail, and commercial/major shipping
  apply the approved revenue, production, and maintenance values together.

Cell levels are committed as a separate event-derived projection so logical
route identity and progressive road-to-rail mode remain stable. Strict replay
validates ownership, preset, atomic structure, prior/next level, cash,
materials, development moves, and the final projection. The latest upgrade is
draft-undoable with exact restoration. Standard asset scoring includes the
configured cash and material development basis.

The portrait route inspector exposes legal upgrades, exact requirements, and
unavailable reasons. Existing Transport and other Tinesty functionality is
preserved.

Verification evidence: 311 TypeScript tests, lint, the 19-route production
build, complete Go tests and vet, focused portrait phone/tablet acceptance, and
whitespace validation pass.

Next: route removal/recovery and facility decommissioning, followed by the
remaining interaction/card/acquisition and deterministic-computer boundaries.
