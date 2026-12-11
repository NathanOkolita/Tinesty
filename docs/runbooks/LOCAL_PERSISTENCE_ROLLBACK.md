# Local persistence rollback and recovery

Date: 2026-12-10

## In-app row recovery

Use this path only when Settings reports that native local-player or preference
storage needs recovery.

1. Do not clear app data, uninstall the app, or edit the rollback source.
2. In Settings, use **Restore preserved rollback copy**.
3. Tinesty validates the complete source before opening SQLite.
4. A successful transaction reloads the app. Confirm the active local player,
   sound/music choices, accessibility settings, and theme.
5. If validation or the transaction fails, leave the app installed and retain
   the displayed error for diagnosis. No automatic reset is permitted.

This action replaces the supported device-preference set, then upserts tracked
local profiles and active selection. A preference absent from the rollback
source returns to its application default. It does not delete or modify game
saves, statistics, identifiers, credentials, profiles, or unrelated database
rows. A malformed or missing rollback source cannot be repaired by this action;
use a separately reviewed recovery file or native database diagnosis when those
workflows are available.

## Application-version rollback

Before release, keep the previously accepted APK/IPA archive and record its Git
revision, database schema version, and acceptance evidence. If a new client must
be withdrawn:

1. stop distribution of the faulty build;
2. preserve the installed application data and collect local diagnostics;
3. verify that the prior client supports the installed schema version before
   installing it; and
4. never downgrade or delete SQLite automatically.

Schema downgrades require a separately implemented and tested forward repair or
export/reinstall/import procedure. The current schema is version 1 and has no
approved destructive downgrade path.

## Acceptance still required

- Android first native launch imports a valid rollback source once — verified
  2026-12-10 on Pixel 10 Pro XL, Android 17/API 37;
- Android unchanged launch skips the import — verified 2026-12-10;
- supported source changes are imported on a later launch;
- injected preference corruption enters read-only recovery — verified
  2026-12-10 on Android;
- forced recovery replaces supported preferences, restores mirrored values,
  defaults missing values, and reloads successfully — verified 2026-12-10 on
  Android;
- failed validation/transaction preserves source and database bytes; and
- browser execution never opens native SQLite.

Equivalent iOS acceptance remains required.
