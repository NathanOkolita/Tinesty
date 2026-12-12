# Gate 3: Frustration computer play

Date: 2026-12-11

## Outcome

Frustration local games now support a mix of one to four human players and deterministic computer seats. The setup screen selects total players separately from pass-around humans; remaining seats use the shared Dickens roster.

The engine adds a reusable stage-search function that discovers legal, disjoint meld groups for every approved stage. It prefers natural tiles before wilds, assigns permanent represented ranks and colors to wilds, and validates the complete result through the same rule functions used for human play.

On a computer turn the policy can place the full pre-draw stage, choose a discard that makes a future stage or immediate table play possible, draw, extend existing sets/runs, form extra melds, and discard. The later 2026-12-11 owner decision permits a final-tile discard to go out and supersedes the retain-final-tile behavior that existed at this checkpoint. Computer hands remain hidden in the UI. Every action uses the public game-engine commands rather than mutating state around validation.

Computer-turn presentation uses the shared AI speed preference (1×, 2×, 4×, or instant), consistent with Run Down. This changes only UI pacing; the deterministic engine policy and committed state are identical at every speed.

The approved-but-unresolved empty-stock stalemate remains an explicit boundary. A computer campaign stops with a clear error at that boundary; it does not invent scoring or silently settle a round.

## Verification

- Stage search produces a rule-valid solution for stages 1–9.
- Seeded 2-, 3-, and 4-player computer campaigns preserve all 108 physical tiles and pass strict serialized-state validation until completion, the campaign bound, or the explicit stalemate boundary.
- 188 TypeScript tests pass.
- Repository lint and the 19-route production web build pass.
- No dependency, native-device, API, AWS, deployment, resource, or cost changed.
