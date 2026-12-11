# Gate 1 toolchain and dependency remediation

Date: 2026-12-10

Branch: `codex/migrate-word-slide-baseline`

Result: **Verified; Gate 1 application-foundation work has not started**

## Scope

This controlled Gate 1 change addresses the Gate 0C toolchain drift, slow local
build loop, and directly fixable dependency advisories. It does not change game
rules, application behavior, persistence, identifiers, infrastructure, AWS
resources, or deployed/mobile-device state.

## Local build improvements

- The devcontainer image now pins npm 11.12.1, matching the root
  `packageManager` declaration.
- Compose has the stable `tinesty-dev` project name so named caches survive
  ordinary restarts and invocations.
- Root workspace dependencies, nested web dependencies, Next.js build output,
  npm downloads, Go modules, and Go build artifacts use persistent named
  volumes rather than disposable containers or the slow host bind mount.
- `post-create.sh` hashes `package-lock.json` and skips `npm ci` only when the
  persistent marker and installed dependency sentinels all match.
- `scripts/local/materialize-native-dependencies.sh` copies only ignored
  approved native-package scopes (`@capacitor` and, after the SQLite approval,
  `@capacitor-community`) from the Docker cache to host `node_modules`.
  This permits Gradle and CocoaPods/Xcode builds without a second host npm
  install or exposing the complete Docker dependency tree.

Measured on this workstation:

- Gate 0 clean npm install: approximately 26 minutes.
- Gate 1 cold dependency population: approximately 5 minutes 45 seconds;
  subsequent clean lockfile installs with warm downloads were about 5 minutes.
- Unchanged-lockfile setup check: 3.8 seconds in the direct workspace check;
  the final retained check exited 0 with `npm ci` skipped.
- First Next build on the new cache: 207 seconds; immediate warm build: 86
  seconds. The post-upgrade Next 16.5.1 build also passed (42-second compile,
  61-second TypeScript phase).
- First Go run while filling caches: 255 seconds; warm run: 21 seconds, with
  all tested packages served from the build cache.

Registry throughput and Docker Desktop filesystem work still dominate actual
lockfile changes. The optimization intentionally targets normal iterations,
where the lockfile is unchanged.

## Dependency remediation

Direct packages remain exactly pinned and the lockfile is committed:

- Capacitor Android/Core/iOS/CLI: 7.6.1 → 7.6.11
- Next.js and `eslint-config-next`: 16.3.5 → 16.5.1

Compatible transitive updates were selected explicitly rather than using
`npm audit fix`, including TypeScript ESLint 8.75.0, cross-spawn 7.1.2,
source-map-js 1.3.0, zod 4.6.7, tar 7.5.24, and patched brace-expansion
versions.

The audit changed from 17 findings (4 critical, 5 high, 8 moderate) to 3
findings (0 critical, 1 high, 2 moderate). The remaining development-tool
entries are `glob`/its nested `minimatch` and `tar`, reached through Capacitor
CLI (`rimraf` and archive handling). Their fully fixed versions require
incompatible parent/major changes. They were not forced with overrides. The
pinned ESLint 9.39.5 release also emits an upstream deprecation warning.

## Verification evidence

- Reproducible `npm ci`: exit 0; 451 packages installed from the final lockfile.
- Warm lockfile check: exit 0; `npm ci` skipped.
- TypeScript: 52 passed, 0 failed.
- Lint: exit 0.
- Next.js 16.5.1 production build: exit 0; all 14 static pages generated.
- Go `go test ./...`: exit 0; game, Transport, and server packages passed.
- Capacitor Android sync: exit 0.
- Capacitor iOS sync: exit 0; pod work intentionally performed on macOS host.
- Android `assembleDebug`: exit 0; 85 tasks, debug APK built.
- CocoaPods: Capacitor and CapacitorCordova 7.6.11 installed; exit 0.
- Unsigned generic iOS Simulator build: exit 0; `App.app` produced.

Non-failing warnings remain for Node's typeless test-module reparsing, Gradle
`flatDir`/future native-access behavior, and CapacitorCordova's deprecated
`WKProcessPool` API. None was introduced as application code in this change.

## Operational notes and rollback

- No app was installed on a device and no AWS/API/deployment action occurred.
- The local named caches and generated host `node_modules` can be deleted
  without losing source. Do not delete the PostgreSQL volume as part of a cache
  cleanup.
- Rollback is the Git reversal of this change plus a devcontainer rebuild. The
  ignored materialized native packages can then be regenerated from whichever
  dependency versions the reverted lockfile specifies.

## Gate boundary

APP-207 local build tooling is implemented and verified for this bounded
scope. The whole Gate 1 shared-client foundation is not complete. The next
change should begin the approved native-only shell/local persistence/profile
foundation and must preserve the imported games and compatibility identifiers.
