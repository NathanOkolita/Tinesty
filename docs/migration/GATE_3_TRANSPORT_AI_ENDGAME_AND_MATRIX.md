# Gate 3 Transport AI endgame and simulation matrix

Date: 2026-12-12

## Implemented boundary

- Local computer players now evaluate the approved empty-bank countdown and
  decide whether to initiate or second it through the same validated commands
  available to human players.
- The deterministic policy uses only public committed state. It evaluates the
  configured network/wealth victory condition, current standing, projected
  availability income or unfinished-route expansion, selected difficulty, and
  the shared opponent personality.
- A computer that is projected behind does not accelerate the game. Expert
  players project farther ahead; Beginner and Intermediate players use simpler
  thresholds, while quick and patient personalities resolve close decisions
  differently.
- The headless Transport simulator now accepts both approved victory
  conditions. A repeatable `npm run simulate:transport --workspace=@tinesty/web
  -- <seed-count>` command exercises the sparse map families across all three
  presets, both victories, 2/3/4 players, and all three difficulty levels.
- Transport also participates in the shared rotated-seat AI evaluator. Mixed
  Beginner/Intermediate/Expert tables preserve each seat's independent level,
  and every difficulty rotates through every starting position.
- Shared opponent personality now affects public legal choices. Enterprising
  personalities emphasize nearby expansion and shipping/rail opportunities;
  analytical personalities weight resources and rail; conservative
  personalities favor central villages and ordinary roads. Difficulty still
  controls search depth and available advanced policy.
- No hidden cards, private inventory, artificial resources, or privileged
  random information enters the policy.

## Verification

- Focused Transport AI/simulation tests: 15 passing.
- Complete TypeScript suite: 352 passing.
- One-seed strategy matrix: 216 completed games, zero engine failures, 27
  shared-win games, and 241 average validated micro-actions. Raw opponent/seat
  totals are diagnostic only and are not a balance or difficulty claim.
- Established 25-seed rotated calibration: 75 equal samples per difficulty.
  Beginner averaged 2.23 place and 2.59 connected towns; Intermediate averaged
  2.04 place and 2.95 towns; Expert averaged 1.11 place and 4.59 towns. Shared
  wins make raw win totals non-exclusive, so place and towns are the directional
  evidence.
- The personality matrix exposed and now covers a route-completion edge case:
  an unfinished path may not complete beside both its origin distribution
  center and destination town when that would give the final ordinary cell
  three connections. Construction inputs are also normalized to exact x/y
  coordinates before persistence.
- Complete three-seed local-game smoke simulator passes.
- Repository lint passes.
- The 19-route production web build passes.
- Complete Go tests/vet passed in the immediately preceding coordinated
  Transport checkpoint; no Go source changed in this slice.
- `git diff --check` passes.

## Remaining boundary

The matrix and rotated sample establish termination, replay safety, and the
intended average difficulty direction on one reference map. They are not a
launch-balance claim across every preset/map/victory combination.
Direct repositioning, unresolved card effects, and owner-approved maps/content
remain separate work.
