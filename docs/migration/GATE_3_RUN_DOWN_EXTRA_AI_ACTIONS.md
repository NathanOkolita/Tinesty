# Gate 3: Run Down extra computer actions

## Outcome

Run Down no longer stalls when a computer plays a `2`, a `10`, or completes
four matching values and therefore earns another play without advancing the
turn number. Each distinct computer action now has a state-derived gate key,
so the next presentation timer and **Play now** control can advance while
timer/tap races for the same action remain guarded.

The action key derives only from visible deterministic game state. It adds no
save field and changes no gameplay rule or random decision.

## Verification

- Regression coverage reproduces a reset that retains the same player and turn
  and proves the next action receives a fresh gate claim.
- All 228 TypeScript tests, lint, the 19-route production build, native sync,
  Android debug build/install/launch, and signed iOS build/install/launch pass.

No dependency, save version, API, AWS, publication, deployment, resource, or
cost changed.
