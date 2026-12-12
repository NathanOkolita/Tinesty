# Gate 3 Busted per-seat AI

Date: 2026-12-11

Status: Verified in automated checks and installed on Android and iPad.

## Outcome

Busted offline setup now configures each computer seat independently with one
unique approved Dickens opponent and a Beginner, Intermediate, or Expert
difficulty. The shared setup supports randomizing unique opponents without
changing selected difficulty. During play, score cards show the opponent's
difficulty and personality.

Difficulty changes only legal risk policy:

- Beginner takes substantial avoidable rolling risk and accepts tempting inherited carry-over.
- Intermediate retains conservative banking and accepts only higher-dice carry-over.
- Expert balances a larger session target while declining reduced-dice carry-over.

All levels use the same scoring, exact-target rule, random rolls, visible state,
and engine commands. Difficulty never changes odds or exposes future rolls.

## Persistence compatibility

Computer player state now persists stable opponent identity and difficulty.
Strict validation rejects unknown, duplicated, mismatched, or leaked AI fields.
The Busted rules version advances from `high-roller-draft-3` to
`high-roller-draft-5`; older preview saves remain untouched and fail closed
under the approved current-game-data retirement policy.

## Verification

- 234 TypeScript tests pass, including independent AI seat persistence,
  duplicate rejection, and divergent legal risk behavior.
- Web lint and the 19-route production build pass.
- 900 seeded games across all lengths and 2/4/8 players completed with zero
  failures (775 average and 2,472 maximum decisions).
- A rotated 25-seed calibration completed 75 normal-length games and showed
  clear Beginner separation with competitive Intermediate and Expert results;
  see `GATE_3_FOUR_GAME_AI_EVALUATION.md`.

No dependency, online API, infrastructure, or deployment changed.

The consolidated signed/debug native build was installed data-preservingly and
launched on the connected Android phone and iPad on 2026-12-12.
