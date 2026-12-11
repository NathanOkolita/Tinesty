# Gate 1 Android persistence acceptance

Date: 2026-12-10

## Environment

- Baseline revision: `62fba4c`; recovery correction verified in the following
  checkpoint commit.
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
9. A controlled invalid `word-shuffle:sound-volume` value was injected with a
   temporary instrumentation package. The native repository rejected the row,
   preserved the database, and displayed the recovery warning and restore
   action.
10. The first restore attempt exposed an edge case: a corrupt preference absent
    from the rollback mirror was not removed. The database was immediately
    restored from a private on-device backup; no database payload left the
    phone.
11. Forced recovery was corrected to delete the complete supported device-
    preference set inside the restore transaction before inserting values that
    are present in the validated mirror. Missing values therefore return to
    application defaults.
12. The controlled injection was repeated. The visible Settings restore action
    completed its transaction, the app relaunched cleanly, and filtered logs
    contained no SQLite, JavaScript, or Android runtime error.
13. The temporary test package and private backup were removed. The production
    app remains installed and running, and its database directory contains only
    `tinestySQLite.db`.

No database payload was copied from the phone. Row-content/count inspection was
not required to establish the lifecycle behavior and remains outside this
acceptance evidence.

## Remaining acceptance

- change a supported preference and prove commit-first persistence across
  relaunch;
- change/select a local profile and prove the same behavior;
- verify a transaction failure preserves both native state and rollback source;
  and
- repeat the applicable lifecycle on physical iOS hardware.

The corruption test was separately authorized and used only a private on-device
backup. An initial Gradle-managed instrumentation run removed the target package
as part of its cleanup, so the successful acceptance used a manually installed
test APK and direct instrumentation instead. No AWS resource, remote service,
or deployment was touched.
