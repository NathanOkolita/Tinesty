# Gate 1 iOS persistence acceptance

Date: 2026-12-10

## Environment

- Device: iPad Pro 11-inch (3rd generation)
- OS: iPadOS 27.2.1
- Transport: paired local-network CoreDevice tunnel
- Package compatibility identifier: `com.nathanokolita.wordshuffle`
- Install mode: signed debug application installed over the existing app;
  application data was preserved.

## Executed evidence

1. The current web bundle copied into the iOS project successfully.
2. Unsigned simulator and signed physical-device builds succeeded. Existing
   SQLCipher/WebKit dependency warnings remained non-failing.
3. CoreDevice installed and launched the application successfully.
4. The native console showed the existing schema and compatibility marker,
   then skipped a repeated import for the unchanged source.
5. Authoritative local-profile and preference queries succeeded.
6. Every observed operation called both `close` and `closeConnection`.
7. The app was relaunched after console capture and its process remained live.
8. No Tinesty SQLite, JavaScript, or runtime error appeared during capture.

No database file or payload was copied from the iPad.

## Remaining acceptance

- change a supported preference and local profile and prove commit-first
  persistence across relaunch;
- inject reversible invalid data and verify read-only recovery plus forced
  restore; and
- execute the manual recovery-file selection/import workflow.

No AWS resource, remote service, deployment, or cost changed.
