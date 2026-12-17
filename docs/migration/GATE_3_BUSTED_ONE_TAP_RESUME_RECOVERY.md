# Gate 3 Busted one-tap resume recovery

Date: 2026-12-16

## Problem

Matches listed an active Busted save and offered **Resume**, but the action only
opened the Busted route. The game then displayed setup because the preserved
save used `high-roller-draft-2` while the current strict boundary requires
`high-roller-draft-5`.

Read-only inspection of the Android test database confirmed that the save was
intact: turn 3, zero active session points, Herbert Pocket's turn, and the
original tile, roll, keep, score, order, and history data were present.

## Resolution

- Busted match-list links include the exact encoded save ID.
- Busted consumes that intent once the matching profile-scoped save is ready
  and resumes it immediately rather than stopping at setup.
- Draft-2 migration is limited to states with `turnScore === 0` and no pending
  carry offer, because those facts make the later carry-roll field
  unambiguous.
- Existing computer names must match the approved AI roster. The migration
  assigns that stable opponent ID and Intermediate difficulty; human and
  invited seats receive null AI fields.
- The migrated value receives the current rules version and then traverses the
  complete strict validator. No validation is bypassed.
- A draft-2 state with an active score remains preserved and fails closed,
  because the app cannot prove whether inherited points have received the
  now-required additional roll.

The next ordinary save after resume writes the current version atomically.

## Verification

- 23 focused Busted and Matches tests pass, including safe migration,
  ambiguous-state rejection, strict validation, and encoded exact-save links.
- The complete TypeScript suite, ESLint, and production export pass.
- Guarded Capacitor sync and Android/iOS native builds pass.
- The APK and signed iOS app installed over the existing apps without clearing
  local data, then launched successfully on the connected Pixel and iPad.

No dependency, database schema, API, AWS resource, hosted deployment,
publication, or billable cost changed.
