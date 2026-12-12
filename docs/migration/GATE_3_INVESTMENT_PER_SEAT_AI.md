# Gate 3 Investment Tinesty per-seat AI

Date: 2026-12-11

Status: Verified in automated checks and installed on Android and iPad.

## Outcome

Investment Tinesty offline setup now configures every computer seat with one
unique approved Dickens opponent and an independent Beginner, Intermediate, or
Expert difficulty. Setup can randomize unique opponents without changing the
selected difficulties. Computer identity, difficulty, and personality are
visible in turn order, the active-turn header, and player details.

Difficulty changes only legal share-purchase strategy:

- Beginner favors lower-cost shares.
- Intermediate retains the previous balance of existing ownership, dynasty
  size, and price.
- Expert also evaluates relative shareholder control before dynasty size and
  value.

Every level uses the same cash, debt limit, coordinate draws, dynasty values,
turn rules, and visible state. No level receives private information or changes
game randomness.

## Persistence compatibility

Computer player state now persists stable opponent identity and difficulty.
Strict validation rejects unknown, duplicated, mismatched, or cross-kind AI
fields. The rules version advances from `investment-dynasty-draft-18` to
`investment-dynasty-draft-19`; older preview saves remain untouched and fail
closed under the approved current-game-data retirement policy.

## Verification

- 234 TypeScript tests pass, including independent AI-seat persistence,
  duplicate rejection, and distinct legal purchase policies.
- Web lint and the 19-route production build pass.
- 300 seeded games across two, three, and four players completed with zero
  failures (472 average and 736 maximum decisions).

No dependency, online API, infrastructure, or deployment changed.

The consolidated signed/debug native build was installed data-preservingly and
launched on the connected Android phone and iPad on 2026-12-12.
