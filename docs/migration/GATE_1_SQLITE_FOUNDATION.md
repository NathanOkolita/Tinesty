# Gate 1 native SQLite foundation

Date: 2026-12-10

Branch: `codex/migrate-word-slide-baseline`

Result: **Implemented and verified**

## Scope

This checkpoint adds the approved native transactional store and its
open-on-demand lifecycle. It does not move or delete existing local values,
install an app on a device, deploy infrastructure, or change game rules.

## Implementation

- Pinned `@capacitor-community/sqlite` 7.0.3 and committed its lockfile changes.
- Synchronized the plugin into Android Gradle and iOS CocoaPods projects.
- Added schema version 1 for local profiles, preferences, new-foundation game
  saves/statistics, and idempotent migration markers.
- Added a serialized connection wrapper that opens, initializes, performs one
  operation, and always closes/releases the native connection.
- Added a native startup bootstrap that prepares and immediately closes the
  database. Browser development is intentionally a no-op.
- Expanded the host native-dependency materializer to include only the approved
  `@capacitor-community` scope in addition to Capacitor's own packages.

Current-version saves, scores, accomplishments, and statistics are not imported.
No compatibility source value is deleted by this checkpoint.

## Verification evidence

- TypeScript: 76 passed, 0 failed.
- Lint: exit 0.
- Next.js 16.5.1 production build: exit 0; 14 static pages generated.
- npm audit: 3 existing Capacitor CLI development-tool findings (0 critical,
  1 high, 2 moderate); the SQLite addition introduced no new advisory.
- Capacitor Android sync: exit 0; SQLite plugin 7.0.3 detected.
- Capacitor iOS sync: exit 0; SQLite plugin 7.0.3 detected.
- Android `assembleDebug` with Java 21: exit 0; 115 tasks and plugin native code
  compiled.
- CocoaPods: CapacitorCommunitySqlite 7.0.3, SQLCipher 4.10.0, and
  ZIPFoundation 0.9.20 installed; exit 0.
- Unsigned generic iOS Simulator build: exit 0.

Non-failing warnings remain in upstream SQLCipher/plugin code, Gradle `flatDir`
handling, and existing CapacitorCordova APIs. The first Android attempts also
exposed local SDK, materialized-package, and Java 25 issues; the documented
Java 21/native-materialization path resolved them before the retained build.

## Operational boundary

The plugin bundles SQLCipher although the database is unencrypted. App-store
encryption declarations require review before release. No mobile-device install,
AWS call, resource/cost change, API deployment, or production action occurred.

The next bounded persistence slice is an idempotent preference/local-profile
import with validation and a completion marker. It must continue to exclude all
current-version game data.

