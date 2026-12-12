# Gate 3 four-game AI evaluation

Date: 2026-12-11

Status: Implemented, verified, and installed on Android and iPad.

## Outcome

The existing rotated-seat AI evaluator now covers all four playable local games:
Run Down, Frustration, Busted, and Investment Tinesty. Every seed runs three
games per engine and rotates Beginner, Intermediate, and Expert through every
seat. Busted reports wins, average place, and average banked score. Investment
Tinesty reports wins, average place, and average final bank.

The evaluator consumes only normal engine commands and legal player-visible
state. It does not grant future-roll, private-hand, random-stream, cash, or rule
advantages. Results are development evidence and never change rules or AI
policies automatically.

## Calibration

The repeatable command `npm run evaluate:ai --workspace @tinesty/web -- 25 500`
produced 75 games per engine and 75 player samples per difficulty:

- Run Down wins: Beginner 18, Intermediate 23, Expert 34.
- Frustration wins: Beginner 0, Intermediate 21, Expert 32; 53 games finished
  and 22 reached the declared 500-action boundary.
- Busted wins: Beginner 13, Intermediate 35, Expert 27; average scores were
  697, 887.1, and 889.8 respectively.
- Investment Tinesty wins: Beginner 17, Intermediate 28, Expert 30; average
  final banks were $77,110.67, $86,629.33, and $83,000 respectively.

This establishes a clear Beginner separation and competitive higher levels.
The sample is not statistical proof, and Intermediate or Expert may lead a
particular metric or game.

## Busted calibration correction

The first expanded run showed that the initial Busted risk labels were
backwards in practice. Busted now advances to `high-roller-draft-5`:

- Beginner accepts tempting carry-over and continues well beyond a sensible
  bank point.
- Intermediate uses conservative banking and accepts carry-over only with at
  least four dice remaining.
- Expert targets a larger bankable session but declines reduced-dice
  carry-over.

All choices remain legal and use the same random rolls and scoring.

## Verification

- 234 TypeScript tests pass.
- Web lint and the 19-route production build pass.
- The 25-seed rotated evaluation completed for all four engines.

The consolidated signed/debug build was installed data-preservingly and
launched on the connected Android phone and iPad. No dependency, API,
infrastructure, or deployment changed.
