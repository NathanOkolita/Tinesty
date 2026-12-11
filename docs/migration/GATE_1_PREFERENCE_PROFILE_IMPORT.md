# Gate 1 preference and local-profile import

Date: 2026-12-10

Branch: `codex/migrate-word-slide-baseline`

Result: **Implemented and locally verified; native-device acceptance pending**

## Scope

This checkpoint imports only validated device preferences and named local
profiles from compatibility browser storage into native SQLite. Browser storage
remains the active application source during this transition. No source value
is deleted, and no old game, score, accomplishment, replay, ad state, device ID,
or development ID is imported.

## Behavior

- Import begins only after the local-profile provider has either loaded or
  created its version-1 profile state.
- Android/iOS open SQLite on demand, apply the schema, perform the import, then
  close and release the connection.
- Every present preference is validated and converted to a typed JSON value.
  Invalid preferences or corrupt profiles reject the import before any import
  task is committed.
- Profiles, preferences, the active-profile preference, and the completion
  marker are written in one native transaction.
- A deterministic source signature makes an unchanged launch a no-op. If an
  eligible source preference/profile later changes before cutover, the next
  native launch safely upserts the new snapshot.
- The original local-storage bytes remain available for recovery and rollback.

The shared animal list was extracted without changing its values so the import
validator and Investment Tinesty use the same approved choices.

## Verification evidence

- TypeScript tests: 80 passed, 0 failed, including import inclusion/exclusion,
  corrupt-value rejection, atomic task construction, and unchanged-marker skip.
- Lint: exit 0.
- Next.js production build: exit 0; all 14 static pages generated.
- Final Android and iOS web-asset copies: exit 0.
- `git diff --check`: exit 0.

The existing typeless Node module warning remains. Native plugin compilation
was verified in the preceding SQLite checkpoint; execution of a real import on
an Android/iOS device remains an acceptance item and no device installation was
performed here.

## Rollback and next work

Rollback is a Git reversal. Since source values are never modified, the app can
continue using the compatibility store. The next persistence slice is typed
SQLite repositories and an authoritative read/write cutover for preferences and
local profiles, with recovery behavior and device acceptance testing. Current
version game data remains excluded.

