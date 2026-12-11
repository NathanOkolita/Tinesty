# Gate 1 manual recovery-file import

Date: 2026-12-10

Branch: `codex/migrate-word-slide-baseline`

Result: **Implemented and locally verified; physical import acceptance pending**

## Scope and decisions

- Settings can select a version-1 `tinesty-preferences-and-profiles` JSON file.
- The complete envelope, timestamp, keys, string values, profiles, active
  profile, and typed preferences are validated before SQLite is opened.
- Unknown keys, retired game data, identifiers, ad state, credentials,
  malformed profiles, and invalid preferences are rejected.
- The player must confirm before the authoritative transaction begins.
- Supported preferences are replaced; omitted preferences return to defaults.
- Backup profiles are restored. Profiles absent from the file are removed only
  when no game save or statistic references them. The owner approved this
  safe-retention exception to the no-merge rule on 2026-12-10.
- The compatibility mirror is replaced only after a successful commit and
  authoritative read-back, then the app reloads.

Current-version games, scores, accomplishments, device identifiers, ad state,
and credentials are neither read from the file nor modified by this workflow.

## Verification

- 91 TypeScript tests pass, including format rejection, excluded-key
  rejection, missing-setting removal, authoritative-profile mirror refresh,
  and referenced-profile retention SQL.
- Full lint passes.
- The optimized production build passes with all 14 static routes.
- Android Capacitor copy and debug APK build pass; the build was installed with
  `adb install -r` on the connected Pixel while preserving app data.
- iOS Capacitor copy and unsigned simulator build pass. Existing SQLCipher and
  WebKit deprecation warnings remain non-failing.

The actual file-selection/import mutation has not yet been executed on a
physical device. Physical iOS device acceptance also remains.

## Rollback and resources

- Code rollback is a Git revert.
- A rejected file or failed transaction leaves the mirror unchanged.
- No AWS call, remote service, deployment, or cost changed.
