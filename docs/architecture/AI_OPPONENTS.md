# Shared AI opponents

Status: implemented local-play foundation, 2026-12-14

## Boundary

Tinesty has twelve stable computer-opponent identities shared by every local
multiplayer game. Difficulty and personality are independent:

- **Difficulty** controls how completely the engine evaluates legal options.
- **Personality** controls which legal strategy the character prefers when
  several approaches are reasonable.

Personality never changes the rules, reads private opponent state, bypasses a
domain command, or weakens save/replay validation. Word Slide remains a solo
game and does not instantiate an opponent.

## Shared behavioral vocabulary

Each approved identity has a unique immutable profile made from six bounded
tendencies:

- risk: willingness to continue or invest for a larger outcome;
- pace: preference for immediate progress over waiting;
- planning: weight placed on future position;
- conservation: preference for retaining scarce assets or flexibility;
- opportunism: willingness to act on a favorable public opening; and
- preference: a stable deterministic tie breaker among equally rated choices.

The source of truth is `apps/web/src/lib/aiRoster.ts`. Opponent IDs remain the
persistence key; names and personality labels must not be used as keys.

## Game expression

- **Run Down:** reserve setup, special-tile conservation, multi-tile shedding,
  and deterministic rank preference.
- **Frustration:** discard-pile opportunism, number of table actions, future
  meld retention, and point shedding.
- **Busted:** carry-over acceptance, banking target, and low-dice risk.
- **Investment Tinesty:** starting dynasty capitalization, color preference,
  share valuation/control, merger exchange/hold/sell choice, and tile-search
  order.
- **Transport Tinesty:** starting location quality, construction mode order,
  option depth, trading terms, facilities, acquisitions, cards, and endgame
  voting.

All final actions still pass through the ordinary game command and strict
validation boundary.

## Evaluation contract

`evaluateAiDifficulties` rotates Beginner, Intermediate, and Expert through
every seat. `evaluateAiPersonalities` holds difficulty at Intermediate, divides
the twelve opponents into fixed three-player cohorts, and rotates every member
through all three seats. It reports wins, place, and the appropriate game score
for all five multiplayer engines.

Run the personality audit from the repository root with:

```text
npm run evaluate:ai --workspace @tinesty/web -- personalities 5 500
```

Automated regression checks require equal sample counts and at least three
distinct outcome fingerprints per engine. Exact win rates are intentionally not
frozen: broader balance changes should be able to improve an engine without
requiring arbitrary snapshot updates.

## Remaining release work

- Investigate severe outliers rather than forcing every personality to have an
  identical win rate; recognizable styles should carry real tradeoffs. The
  2026-12-14 five-seed audit found the clearest follow-up in Busted, where
  Herbert Pocket and Ralph Nickleby recorded zero wins while Betsey Trotwood
  recorded eleven in fifteen samples.
- Expand release calibration beyond the completed five-seed/60-games-per-engine
  campaign after policy changes or materially broader engine balance changes.
- Perform human visual and accessibility acceptance of the original shared
  portraits on representative phones and tablets.

## 2026-12-14 calibration evidence

The larger personality campaign used five seeds, four fixed cohorts, three seat
rotations, and all five multiplayer engines: 60 games per engine and 15 samples
per opponent per engine. It completed without simulation or validation failure.
The audit changed no rule or balance constant. It deliberately records outliers
for later human review instead of normalizing the distinct personalities.
