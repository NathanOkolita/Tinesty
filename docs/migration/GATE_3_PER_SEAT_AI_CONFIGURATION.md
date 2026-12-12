# Gate 3 per-seat AI configuration

Date: 2026-12-11

## Outcome

Run Down and Frustration local setup now configure every computer seat independently. Each seat selects one unique opponent from the approved twelve-member Dickens roster and one Beginner, Intermediate, or Expert difficulty. A Randomize action chooses unique roster members without changing difficulty. Intermediate remains the default.

Opponent identity and difficulty are persisted on the computer player rather than inferred from seat order or stored as a game-wide setting. Human players carry explicit null AI fields. Strict save validation rejects unknown opponents, mismatched names, invalid difficulties, duplicate opponents, and human/computer field leakage.

Run Down now reads the active computer's own difficulty for private reserve setup and play decisions. Frustration reads the active computer's own difficulty: Beginner uses a deliberately simpler discard policy and at most one optional table action, Intermediate retains the existing stage-aware policy with a bounded table-action allowance, and Expert uses the full existing action search. All levels use only legal engine commands and the same visible/hidden information.

## Compatibility

- Run Down advances from `run-down-local-2` to `run-down-local-3`.
- Frustration advances from `frustration-local-2` to `frustration-local-3`.
- Older preview saves remain untouched and fail closed at the strict persistence boundary. The owner previously waived migration of current pre-foundation game data.
- No online contract, database schema, dependency, provider, or infrastructure changed.

## Evidence

- Shared roster tests cover unique defaults, strict validation, and seat-count reconciliation.
- Game tests cover independent per-seat persistence and duplicate-opponent rejection.
- The complete TypeScript suite passes with 222 tests.
- Lint and the 19-route production build pass.
- The 240-game deterministic local verification reports zero Run Down, Busted, or Investment failures; Frustration completes or reaches its declared bounded limit without an engine failure.

## Remaining AI work

- Add outcome metrics that compare mixed difficulty seats under identical seeded deals; termination alone is not a strength claim.
- Tune policies only from repeatable metrics and legal information.
- Add game-specific personality behavior independently from difficulty.
- Approved original portrait artwork remains unimplemented.
