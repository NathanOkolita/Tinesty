# Gate 3 per-seat AI configuration

Date: 2026-12-11

## Outcome

Run Down and Frustration local setup now configure every computer seat independently. Each seat selects one unique opponent from the approved twelve-member Dickens roster and one Beginner, Intermediate, or Expert difficulty. A Randomize action chooses unique roster members without changing difficulty. Intermediate remains the default.

Opponent identity and difficulty are persisted on the computer player rather than inferred from seat order or stored as a game-wide setting. Human players carry explicit null AI fields. Strict save validation rejects unknown opponents, mismatched names, invalid difficulties, duplicate opponents, and human/computer field leakage.

Run Down now reads the active computer's own difficulty for private reserve setup and play decisions. Beginner reserves low tiles, Intermediate favors flexible middle values, and Expert preserves high/special endgame tiles; all use the proven terminating conservative play policy. Frustration reads the active computer's own difficulty: Beginner draws conservatively and makes at most one optional table action, Intermediate takes a discard only when it immediately completes the stage and makes up to four table actions, and Expert also recognizes usable qualified-table discards and uses the full legal action search. All levels use only legal engine commands and the same visible/hidden information.

The game screens now show a shared difficulty/personality badge for computer players, including while the active computer is thinking. This is presentation only and does not expose a private hand.

## Compatibility

- Run Down advances from `run-down-local-2` to `run-down-local-3`.
- Frustration advances from `frustration-local-2` to `frustration-local-3`.
- Older preview saves remain untouched and fail closed at the strict persistence boundary. The owner previously waived migration of current pre-foundation game data.
- No online contract, database schema, dependency, provider, or infrastructure changed.

## Evidence

- Shared roster tests cover unique defaults, strict validation, and seat-count reconciliation.
- Game tests cover independent per-seat persistence and duplicate-opponent rejection.
- The complete TypeScript suite passes with 224 tests.
- Lint and the 19-route production build pass.
- The 240-game deterministic local verification reports zero Run Down, Busted, or Investment failures; Frustration completes or reaches its declared bounded limit without an engine failure.
- `npm run evaluate:ai --workspace @tinesty/web -- 25 500` rotates all three levels through all three seats for 75 games per engine. Run Down recorded 18/23/34 wins and average places 2.13/2.00/1.83 for Beginner/Intermediate/Expert. Frustration recorded 0/21/32 wins, 3.08/8.77/8.91 completed stages, and 599/302.8/257.6 average penalty points; 53 games finished and 22 reached the declared 500-action evaluation boundary. These are repeatable directional calibration results, not statistical proof or a promise that the stronger level wins every game.
- The expanded simulation found an invalid all-wild run candidate in Frustration's internal search. Candidate generation now excludes a run without its required natural anchor, with direct regression coverage.
- Capacitor sync and native builds pass. The data-preserving Android install launches on the connected Pixel. The signed data-preserving iPad install succeeds; automated launch was denied only because the iPad was locked.

## Remaining AI work

- Add game-specific personality behavior independently from difficulty.
- Approved original portrait artwork remains unimplemented.
