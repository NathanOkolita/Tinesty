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
- Supported device preferences are replaced from the mirror; absent values
  return to application defaults. Profiles, active selection, and the marker
  are upserted in the same transaction.
- Games, statistics, identifiers, credentials, and unrelated rows are neither
  deleted nor updated.
- The client reloads only after a successful commit. Failure keeps recovery
  mode active and retains both source and database state for diagnosis.
- Browser development reports that the action is native-only.

## Evidence

- A new transaction test proves that forced recovery does not query/obey an
  unchanged marker, removes the complete tracked preference set, and commits
  the expected mirrored values atomically.
- A deterministic failure-path test proves the restore transaction error is
  propagated, exactly one transaction is attempted, and the rollback source
  remains byte-for-byte unchanged.
- All 88 TypeScript tests pass.
- Full lint and the optimized 14-route production build pass.
- Android and iOS Capacitor copies pass.
- Physical Android acceptance injected an invalid preference that was absent
  from the mirror. The repository entered read-only recovery, the visible
  Settings restore action replaced the tracked preferences, and a clean
  relaunch emitted no SQLite, JavaScript, or Android runtime error.

Equivalent iOS acceptance and failed-transaction preservation remain pending.
The temporary Android test package and private on-device backup were removed.
No database payload was exported, no AWS call was made, and no deployment
changed.
