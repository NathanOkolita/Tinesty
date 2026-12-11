# Local persistence architecture

Date: 2026-12-10

## Decision

Tinesty's Android and iOS clients use `@capacitor-community/sqlite` 7.0.3 as
the native transactional store. Browser execution remains a development and
test surface and does not open SQLite.

The plugin bundles SQLCipher on both mobile platforms even though Tinesty
currently creates an unencrypted database (`no-encryption`). Store-release
work must review the resulting Apple/Google encryption declarations before a
submission. Application secrets and credentials must never be stored here.

## On-demand lifecycle

The database is not held open for the lifetime of the application. Every
operation is serialized and follows this lifecycle:

1. create or retrieve the native `tinesty` connection;
2. open it;
3. enable foreign-key enforcement and apply the idempotent schema;
4. perform one caller operation;
5. close the database and release the plugin connection in `finally`.

This keeps idle resource use low and makes "turn the database on and off as
needed" an explicit application invariant. Concurrent callers are queued so
they cannot race the shared native connection. If both caller work and cleanup
fail, the caller's original error is preserved.

The application bootstrap opens, upgrades, and immediately closes the store on
native startup. Later repositories use the same `withTinestyDatabase` boundary
for their short transactions.

## Schema version 1

SQLite `user_version` is 1. The initial schema contains:

- `local_profiles` for named local players;
- `preferences` for device/profile settings;
- `game_saves` for new-foundation resumable games and immutable rule versions;
- `statistics` for new-foundation per-profile game metrics; and
- `migration_markers` for idempotent compatibility imports.

The presence of future save/statistic tables does not authorize importing old
game data. By owner decision, current-version saves, scores, accomplishments,
and statistics are retired at cutover. Only preferences and local profiles are
eligible for compatibility import.

## Migration rules

- Schema changes increment `user_version` and must be transactional and tested.
- Compatibility import validates preferences/profiles before committing them
  with its completion marker in one transaction. An unchanged source signature
  is a no-op; eligible source changes are upserted on the next native launch.
- Source browser-storage values remain untouched until a separately verified
  cutover and rollback procedure.
- A failed import must remain retryable and must not write a completed marker.
- Gameplay rule/version migration is separate from storage-schema migration.

The compatibility importer is implemented. Named local profiles and supported
preferences now use typed SQLite repositories as the authoritative native
read/write source. A native write commits and closes SQLite before its exact
browser-storage value is refreshed as a rollback mirror and before React state
is updated. Multi-value actions such as restoring all theme colors commit in a
single transaction.

Browser development continues to use browser storage as its local mock. Invalid
native rows are never silently reset: profiles enter read-only Guest recovery,
while invalid preferences present safe defaults and disable preference edits
with an explicit Settings warning. In both cases the rollback mirror remains
untouched for recovery.

When either recovery state is active, Settings offers a native-only rollback
action. It validates the complete preserved compatibility source before opening
SQLite, then replaces the tracked device-preference set, upserts profiles and
active selection, and refreshes the completion marker in one transaction. A
tracked preference absent from the mirror returns to its application default.
It does not delete or modify game saves, statistics, identifiers, credentials,
profiles, or unrelated rows. The app reloads only after a successful commit.
See `docs/runbooks/LOCAL_PERSISTENCE_ROLLBACK.md`.

Manual recovery files use the same validation and atomic preference/profile
write path. File import replaces supported preferences and prunes profiles
absent from the file only when no save/statistic row references them. This
safe-retention exception prevents recovery from orphaning active games or
deleting lifetime statistics. The compatibility mirror is refreshed from an
authoritative read-back only after commit.

## Retention and selective reset

Completed and abandoned local saves default to 365-day retention, selectable
as 30/90/180/365 days or unlimited. Cleanup runs through the on-demand database
and cannot match active saves. Lifetime statistics, profiles, preferences, and
assets are outside automatic cleanup. Manual reset categories are independent
and confirmed; profile reset preserves profiles referenced by active saves or
lifetime statistics.
