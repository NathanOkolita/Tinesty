# Gate 1 native rollback recovery

Date: 2026-12-10

## Scope

This checkpoint adds an explicit recovery path for invalid native SQLite
profile or preference rows. It uses the exact compatibility source retained
after each successful native commit. It is not a game-data restore, backup-file
import, database reset, or schema downgrade.

## Guarantees

- The full source is parsed and validated before SQLite opens for restoration.
- Recovery bypasses only the unchanged-source marker optimization.
- Profiles, active selection, supported preferences, and the marker are
  upserted in one transaction.
- Games, statistics, identifiers, credentials, and unrelated rows are neither
  deleted nor updated.
- The client reloads only after a successful commit. Failure keeps recovery
  mode active and retains both source and database state for diagnosis.
- Browser development reports that the action is native-only.

## Evidence

- A new transaction test proves that forced recovery does not query/obey an
  unchanged marker and still commits the expected tracked values atomically.
- All 87 TypeScript tests pass.
- Full lint and the optimized 14-route production build pass.
- Android and iOS Capacitor copies pass.

Real-device import, injected-corruption, and rollback acceptance remain pending.
No app was installed, no AWS call was made, and no deployment changed.
