# Gate 3 Transport direct repositioning

Date: 2026-12-12

Rules version `transport-local-29` completes the approved local OPEN-07
construction boundary by implementing direct repositioning of unfinished
infrastructure.

## Implemented boundary

- One open terminal road, rail, or shipping cell can move atomically to another
  legal location on its existing unfinished route.
- One declared unfinished road or rail bridge can move only as a complete span
  to another declared span of the same size.
- Every reposition uses exactly two normal construction placements, preserves
  route identity, lineage, mode, and physical route-tile ownership, and cannot
  draw from a Rapid/Major Construction allowance.
- Source construction spend is not refunded. The destination pays all normal
  mode, terrain, bridge, crossing, fictional-cash, and material costs.
- Distribution-center support cells, crossing cells, nonterminal ordinary
  cells, mergers, branches, and invalid endpoints fail closed.
- A legal move may finish the existing route and receives its normal one-time
  destination reward. The transaction is committed immediately and is not
  construction-draft undo.
- Strict replay recomputes the complete source/destination transaction and
  rejects modified cost, inventory, topology, or event data.
- The portrait client exposes reposition targets from the selected unfinished
  route and the bundled game guide describes the same boundary.

## Verification

- 360 TypeScript tests pass, including ordinary terminal-road and whole-bridge
  repositioning tests.
- The complete 216-game Transport strategy matrix passes across four map
  families, three economy presets, two victory conditions, three difficulties,
  and two-, three-, and four-player games (241 average validated actions).
- Repository lint and the 19-route production build pass.
- Complete Go tests and `go vet ./...` pass in the pinned Go tools container.
- `git diff --check` passes.

No native build, device install, API deployment, AWS action, publication,
dependency change, or real-money system is part of this checkpoint.

## Remaining decision boundary

The approved local OPEN-07 bridge/card/reposition construction work is now
complete. Hostile-card timing/lifecycle and acquisition/defense (OPEN-09/10),
online authority/progression/privacy and pinned-version retention
(OPEN-12/13/14), final map/content approval (OPEN-15), and launch-strength
balance calibration remain separate work.
