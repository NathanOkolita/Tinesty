# Gate 1 physical retention acceptance

Date: 2026-12-11

Branch: `codex/migrate-word-slide-baseline`

Result: **Android passed; iOS and interactive reset/import acceptance pending device unlock**

## Safety procedure

- Stopped the native apps before copying authoritative data.
- Created private temporary Android app-container and iPad SQLite/WebKit
  backups.
- Verified both original SQLite databases with `PRAGMA integrity_check`.
- Seeded only fixed `acceptance-*` rows into working copies.
- Did not expose profile names, preference values, game payloads, credentials,
  or device identifiers in repository evidence.

## Android result

The fixture contained an expired completed save, an equally old active save,
and a recent completed save, with 30-day retention selected. After launch:

- the expired completed save was deleted;
- the old active save remained; and
- the recent completed save remained.

The original Android database was then restored and matched the pre-test
SHA-256 exactly; its integrity check passed. The app remains stopped pending
interactive acceptance because the phone is locked.

An error-level system log contained a Capacitor `triggerEvent` JavaScript error
during the broader capture. A later isolated filter returned no repeat. Treat
this as a follow-up observation, not a retention failure, unless reproduced.

## iOS result

The fixture was staged, but iPadOS explicitly denied app launch because the
device was locked. The database therefore remained unchanged, as expected for
a test that never ran. The original iPad database was restored and matched the
pre-test SHA-256 exactly.

## Remaining acceptance

- Unlock both devices.
- Repeat iOS retention launch with console evidence.
- Perform the confirmed Settings reset categories against seeded data and
  verify their protected-row boundaries.
- Exercise physical recovery-file selection/import.
- Exercise iOS invalid-row detection and restore the original data.

No user save was deleted, no source database was left modified, and no AWS
resource or cost changed.
