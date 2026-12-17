# Gate 3 — local careers, rematches, and AI refinement

## Scope

This decision-free Gate 3 pass implements the approved positive-only local progression model without changing game scoring or online contracts.

## Delivered

- Added an idempotent shared local-career repository backed by the existing native SQLite `statistics` table and a browser development mirror.
- Guests remain transient and never receive persisted career data.
- Added completed games, attributable wins, per-game personal bests, 10/50/100/500 completion achievements, permanent defeated-opponent achievements, and one permanent game-specific victory achievement per multiplayer game.
- Every human seat may bind explicitly to a distinct local profile. Bound seats receive individual results; a single unbound human falls back to the active profile and a multi-human unbound seat is never guessed.
- Added a unified local career panel to Statistics while preserving Word Slide's detailed mode statistics and trophies.
- Added same-setup rematches and explicit change-setup actions to Busted, Run Down, Frustration, Investment Tinesty, and Transport Tinesty result flows.
- Bounded Busted's most extreme AI risk policies. Aggressive opponents no longer accept one-die carry opportunities and all intermediate personalities bank within a 70–90 point policy range.
- Reused the shared accessible player/AI portrait components in the career display.

## Persistence and compatibility

- Native metric key: `career:v1`.
- Native completion receipts: `career-receipt:<stable-final-state-hash>`.
- Browser development key: `tinesty:browser-careers:v1`.
- No schema migration or dependency change was required.
- Existing saves, Word Slide accomplishments, rules, and game engine state remain untouched.

## Verification

- Shared career reducer tests cover positive accumulation, permanent achievements, max/min personal bests, and stable completion keys.
- Browser repository test covers duplicate completion receipt handling.
- Busted policy test covers personality distinction and bounded carry/bank thresholds.
- All 388 TypeScript tests pass. Web lint and the 19-route production build pass inside the devcontainer.
- The repeated five-seed campaign completed 60 games per engine and 15 samples per opponent. In Busted, Herbert improved from 0 to 3 wins and Betsey fell from 11 to 5; Ralph remained at 0 with a better average score, so additional playtest evidence is still warranted before another personality change.

## Rollback

Remove the shared career modules and their game hooks. Existing `statistics` rows are isolated by metric key and can be left in place safely; removing them is not required to restore prior behavior.

## Next

- Collect a larger Busted playtest sample before changing Ralph again; the repeated five-seed campaign is too small for another personality-specific adjustment.
- Perform device visual review of career cards and all result rematch actions at phone and tablet sizes.
- Complete human visual and assistive-technology review of per-seat profile binding.
