# Gate 3 Matches metadata and Transport ownership patterns

Date: 2026-12-12

## Scope

This checkpoint closes two approved, decision-free presentation requirements.
It changes neither gameplay nor persistence shape.

## Privacy-safe local Matches metadata

Every current local engine already publishes a bounded public summary:

- Word Slide: difficulty/pace, Lightning stage, or Waterfall unique-word count;
- Investment Tinesty, Busted, and Run Down: turn information;
- Frustration: round and turn information; and
- Transport Tinesty: starting-village progress or round and turn information.

The Matches projection now allowlists those exact game-specific formats. A
malformed, obsolete, or unexpectedly detailed label is omitted. The list still
queries only the separate save-metadata rows and never deserializes a hand,
board, material inventory, or other private game state.

## Color-independent Transport ownership

The four Transport seats retain their established colors and now also receive
stable solid, forward-stripe, backward-stripe, and dot patterns. The patterns
appear on claimed starting towns, route cells, and the visible player legend.
Accessible labels name the same ownership pattern, so color is not the sole
ownership signal.

A built road is now an informational board control. Tapping it opens the same
public owner, named-endpoint, operational-state, tile-count, and joined-lineage
summary available in Game details. The panel reveals no hand or material
inventory and can be dismissed without changing the route.

This is a presentation-only layer. It does not change route identity, map
content, event replay, save data, or the `transport-local-6` rules version.

## Verification

- 267 TypeScript tests pass, including distinct/repeating ownership-pattern
  coverage and accepted/rejected Matches label cases.
- Complete lint and the 19-route production build pass.
- The focused Merchant production-export flow passes on portrait phone and
  tablet, including ownership patterns and on-board route inspection.
- Existing complete Go and deterministic-simulation evidence remains
  applicable because no engine, Go, dependency, or build configuration changed
  in this checkpoint.

No native build, device operation, API call, AWS action, publication,
deployment, resource, or cost was involved.
