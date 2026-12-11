# Gate 3 native credential-storage foundation

Date: 2026-12-11

Branch: `codex/migrate-word-slide-baseline`

Result: **Implemented and locally verified; provider sign-in is not implemented**

## Approved scope

The owner approved the recommended Capacitor 7 secure-storage dependency for
the future Apple/Google session flow. This checkpoint creates only the native
credential boundary. It does not enroll a provider, create an account, call an
API, change a database schema, install an app on a device, or deploy anything.

## Dependency review

- `@aparajita/capacitor-secure-storage` is pinned exactly at 7.1.6 (MIT).
- The plugin uses iOS Keychain and Android Keystore-backed AES-GCM storage.
- Its browser implementation uses unencrypted `localStorage`, so Tinesty never
  initializes or calls the plugin outside a native Android/iOS runtime.
- iCloud synchronization is explicitly disabled.
- iOS keychain access is `whenUnlockedThisDeviceOnly`, preventing migration of
  the refresh credential to another device through a backup.
- The existing native-dependency materializer now includes only the required
  ignored `@aparajita` scope in addition to the approved Capacitor scopes.

The lockfile also resolves the plugin's declared `@capacitor/app` dependency at
7.1.2. No application code uses that package in this checkpoint.

## Credential contract

Only a strict version-1 refresh-session envelope may be persisted:

- opaque refresh token;
- absolute ISO-8601 expiration timestamp; and
- schema version.

Access tokens are not part of this repository and are intended to remain
memory-only. Credentials are excluded from SQLite, browser storage, rollback
mirrors, recovery exports, development fixtures, and logs.

Operations are serialized. The native adapter is initialized once, and removal
targets only the exact versioned refresh-session key. Browser reads return no
session and browser writes/removals fail closed without importing or invoking
the plugin. Malformed native data raises an explicit error and is retained for
diagnosis rather than silently cleared or reset.

## Verification evidence

- 108 TypeScript tests passed, including six new credential tests.
- ESLint exited 0.
- Next.js 16.5.1 production build exited 0; all 16 static routes generated.
- npm audit remains at the same three Capacitor CLI development-tool findings:
  0 critical, 1 high, 2 moderate. No automatic fix or override was applied.
- Capacitor sync detected secure storage 7.1.6 on Android and iOS.
- Android debug build exited 0; 142 tasks, including the plugin's Java code.
- CocoaPods installed AparajitaCapacitorSecureStorage 7.1.6 and KeychainSwift
  21.0.0.
- Unsigned iOS Simulator build exited 0.

The test suite verifies fail-closed browser behavior, validated native
round-trip, corruption retention, exact-key removal, strict envelope fields,
and operation serialization. Native compile verification does not claim a
physical-device keychain/keystore round-trip.

## Security and operational boundary

No real credential exists and no provider callback is wired. The existing
development online mock remains request-free and contains no credential or
provider assertion. No AWS call, publication, deployment, resource, cost, or
device mutation occurred.

Rollback is a Git reversal followed by Capacitor sync and native dependency
materialization. Since no credential has been written, rollback has no session
data migration requirement.

## Next bounded app work

Before live sessions, define and implement the provider-neutral session state
machine and API contract for provider assertion exchange, rotated refresh,
sign-out/revocation, expired/corrupt credential recovery, and recent reauth.
Apple/Google provider enrollment and native SDK choices remain separate
approval/dependency decisions.
