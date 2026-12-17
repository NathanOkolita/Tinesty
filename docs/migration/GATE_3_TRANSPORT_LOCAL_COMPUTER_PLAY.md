# Gate 3 Transport local computer play

Date: 2026-12-12

## Boundary

Transport Tinesty rules version `transport-local-21` adds the first complete,
deterministic offline computer-turn loop without changing the approved game
economy or exposing private state.

## Implemented

- Local setup now independently chooses total seats and human seats. Remaining
  seats use the shared twelve-opponent Dickens roster with a per-seat Beginner,
  Intermediate, or Expert selection.
- Computer identity and difficulty persist in the strict Transport state.
  Humans cannot carry computer metadata, and computer names must match their
  stable approved roster identities.
- Starting-village selection uses only the public candidate map, unclaimed
  towns, fixed resources, and deterministic difficulty-ranked evaluation.
- A computer turn advances as visible micro-actions through the same strict
  construction, purchase, and end-turn commands used by human play. No direct
  state mutation, hidden map knowledge, discounted cost, or extra allowance is
  available to the policy.
- The shared computer turn card, personality badge, presentation-speed setting,
  and race-safe **Play now** gate are used. Human controls are not exposed while
  a computer owns the action.
- Baseline computer construction is deliberately conservative: it evaluates
  ordinary legal road placements, buys a tile only when empty, and otherwise
  ends the turn. Advanced rail, shipping, facilities, recovery, protection,
  trading, and endgame strategy remain calibration work rather than invented
  rules.

## Verification

- Focused tests prove legal deterministic village selection, identical choices
  for identical public state and seed, a distinct key for each presented
  micro-action, strict validation after every action, turn completion, and
  rejection of mismatched computer identity.
- The unified headless verifier keeps all twelve two-turn candidate-map probes
  and additionally completes one strict two-computer game in every geography
  family per seed. The three-seed smoke run completes 12 Transport games in an
  average 183 visible engine actions, alongside 36 bounded map probes.
- All 324 TypeScript tests, lint, the 19-route production build, the complete Go
  suite and vet, and four focused Transport Playwright checks across portrait
  phone/tablet pass.

## Non-goals

- No online match, API, device installation, native change, AWS action, or cost.
- No final map approval or unresolved route-repositioning/crossing-recovery
  decision.
- No claim that the initial computer policy is balanced or launch-strength.
