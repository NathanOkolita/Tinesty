# Tinesty source and build authority

Status: **Owner requested and verified**
Verified: 2026-12-15

## Sole source of truth

- Host repository: `/Users/nokolita/development/tinesty`
- Git remote: `https://github.com/NathanOkolita/tinesty.git`
- Devcontainer workspace: `/workspaces/tinesty`
- Required repository marker: `.tinesty-authoritative-repository`
- Required bundled marker: `apps/web/public/tinesty-build-origin.txt`

The historical `/Users/nokolita/development/word-shuffle` directory is retained
only as recovery provenance. It is not an application source, build source,
native-sync source, installation source, or deployment source.

Legacy compatibility strings such as the current native bundle identifier,
database name, or old asset filenames do not confer source authority and must
not be interpreted as a second repository.

## Enforced controls

1. Root and web native-sync scripts run
   `scripts/assert-mobile-build-origin.mjs` before building or copying assets.
2. The authority guard verifies the exact marker, root package identity,
   controlling product/library documents, approved shell, library contract,
   and bundled marker.
3. Android and iOS bundles carry `tinesty-build-origin.txt`; final artifacts
   are checked before installation.
4. The active devcontainer binds only the Tinesty host repository at
   `/workspaces/tinesty`. No active container mounts the historical repository.
5. The historical repository contains a retired-source marker and fail-closed
   npm, Next, Capacitor, Gradle, and Xcode build guards.
6. Historical workspace, API, and PostgreSQL containers remain stopped.

## Verification evidence

- Host and container Git roots resolve to the Tinesty repository.
- Host and container authority checks pass.
- The active container mount is
  `/Users/nokolita/development/tinesty -> /workspaces/tinesty`.
- Root build and mobile-sync attempts in the historical repository fail.
- Direct historical Gradle and Xcode builds fail with explicit retired-source
  errors.
- Current Android and signed iOS artifacts contain
  `tinesty-authoritative-mobile-source-v1`.
- Only `tinesty-dev-workspace-1` and `tinesty-dev-postgres-1` remain active.

## Operating rule

Do not bypass or remove a source-authority guard to obtain a build. If a guard
fails, correct the working directory or repository state. Re-enabling the
historical repository as a build source requires a new explicit owner decision;
it is not a rollback path.
