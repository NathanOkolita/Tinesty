# Gate 3: Investment Tinesty engine simulation

Date: 2026-12-11

## Outcome

Investment Tinesty computer decisions now live in the deterministic game engine
instead of the React timer. One engine step handles:

- legal tile placement and one permitted unplayable-tile exchange;
- dynasty founding and dissolved-dynasty restart;
- split retention and new/restarted split dynasties;
- merger survivor/order decisions and shareholder exchange/sale allocation;
- share selection, purchase, and purchase completion; and
- the optional valid end-game decision and final settlement.

React retains only pacing and visual presentation. A seeded all-computer runner
automatically acknowledges completed merger summaries for headless play while
the interactive screen continues to pause for the player-facing summary.

The checked-in command `npm run simulate:investment -- 100` ran 300 complete
games across 2, 3, and 4 players with zero failures. Games averaged 471 engine
decisions and 110 turns; maximums were 878 decisions and 221 turns. These are
regression observations, not final balance targets.

## Verification

- 185 TypeScript tests pass, including one-step strict-state validation and
  seeded full settlement for every player count.
- Focused Investment Tinesty lint passes.
- The 19-route production web build passes.
- No dependency, gameplay rule, save version, device, API, AWS, publication,
  deployment, resource, or cost changed.

