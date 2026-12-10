# Gate 0C executable baseline

Date: 2026-12-10

Branch: `codex/migrate-word-slide-baseline`

Result: **Baseline established; dependency-security remediation required before
feature work**

## Environment

- Isolated Compose project: `tinesty-migration`
- Node.js: 22.23.2
- Repository-declared npm: 11.12.1
- Recovered devcontainer npm: 10.9.8
- Go tools image: 1.24.7
- PostgreSQL: 16.15

The recovered devcontainer does not install the npm version declared in the
root `packageManager` field. An npm 10 install was abnormally slow and left a
partial nested dependency tree. After stopping that disposable process and
clearing only generated `node_modules` contents, the authoritative clean
install used:

```text
npx -y npm@11.12.1 ci --no-audit --no-fund
```

It completed successfully with 451 packages in approximately 26 minutes. The
long duration was dominated by registry latency and extraction through the
Docker bind mount. No lockfile or dependency version was changed.

## Verification results

### Go

`go test ./...` exited 0.

- `internal/game`: pass
- `internal/games/transport`: pass
- `internal/server`: pass
- command, migration, and observability packages compiled and reported no test
  files

### TypeScript game logic

`npm run test:words --workspace @tinesty/web` exited 0.

- 52 tests passed
- 0 failed, skipped, cancelled, or todo
- covered board potential, shared dictionary bytes/filtering, Busted scoring
  and carry-over, ad scheduling, Investment Dynasty setup/gameplay/mergers,
  milestones, Lightning definitions, and completion bonuses

Node emitted `MODULE_TYPELESS_PACKAGE_JSON` performance warnings because
`apps/web/package.json` does not declare a module type. This did not fail the
suite.

### Lint

`npm run lint` exited 0 with no lint findings.

### Production build

A retained `npm run build` container exited 0.

- Next.js 16.3.5 compiled successfully
- TypeScript validation completed
- all 14 static pages generated
- recovered routes include the home, Word Slide modes, Busted,
  Investment Dynasty, Transport proof, leaderboard, and settings

### Dependency audit

`npm audit --json` exited 1.

- critical: 4
- high: 5
- moderate: 8
- total: 17

Direct critical dependencies with non-major fixes reported by npm:

- `@capacitor/android` 7.6.1 → 7.6.11
- `@capacitor/ios` 7.6.1 → 7.6.11
- `next` 16.3.5 → 16.5.1

The remaining findings are transitive packages including
`cross-spawn`, `brace-expansion`, `sharp`, `source-map-js`, `tar`,
`zod`, and TypeScript ESLint packages. The audit also warns that the pinned
ESLint 9.39.5 release is deprecated.

No automatic audit fix or dependency upgrade was applied. Security remediation
must be a separately reviewed foundation change with the same tests, lint,
build, Capacitor synchronization, and native build checks repeated afterward.

## Repository and scope

- The Git working tree remained clean after tests and build output because all
  generated products are ignored.
- No application source, lockfile, game rule, identifier, save format, or
  infrastructure file was changed.
- No Android or iOS native build, device installation, or store operation was
  performed.
- No AWS call, resource, deployment, or expense occurred.
- The isolated local Compose services can be stopped while preserving their
  named caches for later verification.

## Gate conclusion

Gate 0 now has a reproducible imported baseline and known verification status.
Gate 1 must begin with a narrow toolchain/dependency-security remediation
proposal before shared-client foundation changes. Native synchronization and
Android/iOS builds are required after those approved dependency updates.
