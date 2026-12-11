# Gate 1 Android persistence acceptance

Date: 2026-12-10

## Environment

- Revision under test: `62fba4c`
- Device: Pixel 10 Pro XL
- OS: Android 17, API 37
- Transport: paired secure wireless ADB
- Package compatibility identifier: `com.nathanokolita.wordshuffle`
- Install mode: debug APK with `adb install -r`; existing application data was
  preserved.

## Executed evidence

1. The current Android bundle built successfully: 115 Gradle tasks, 51
   executed and 64 up to date.
2. Installation succeeded and `MainActivity` launched. The process remained
   live.
3. Capacitor registered `CapacitorSQLite`; the bundled SQLCipher library loaded
   successfully.
4. `tinestySQLite.db` was created and the version-1 schema plus
   `PRAGMA user_version = 1` executed.
5. First launch completed the compatibility import. On a clean-log relaunch,
   the client queried the completed source marker and did not call an import
   transaction again.
6. Native profile and preference repository queries succeeded.
7. Each observed database operation called both `close` and
   `closeConnection`. The database directory contained only the database file,
   with no lingering journal/WAL files.
8. Filtered logs contained no `SQLiteLog` or `AndroidRuntime` error.

No database payload was copied from the phone. Row-content/count inspection was
not required to establish the lifecycle behavior and remains outside this
acceptance evidence.

## Remaining acceptance

- change a supported preference and prove commit-first persistence across
  relaunch;
- change/select a local profile and prove the same behavior;
- inject a reversible invalid profile/preference row, verify read-only recovery,
  then run the explicit rollback action;
- verify a transaction failure preserves both native state and rollback source;
  and
- repeat the applicable lifecycle on physical iOS hardware.

Corruption injection is a controlled mutation and was not inferred from the
general install/test authorization. No AWS resource, remote service, or
deployment was touched.
