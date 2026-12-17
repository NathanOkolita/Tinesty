# Gate 3 — authenticated Run Down online slice

Date: 2026-12-15
Status: implemented and locally verified; no deployment authorized or performed

## Scope

- Added opaque, SHA-256-digested 24-hour access credentials and rotating
  30-day-inactivity refresh credentials. Refresh reuse revokes the complete
  session family.
- Added authenticated create/list/load/invitation/turn endpoints for the
  provider-neutral match contract, plus career and friendship reads and friend
  invitation creation/decision.
- Added deterministic server-owned Run Down state and randomness. The Go
  engine authoritatively validates private setup, turn ownership, current tile
  stage, same-rank plays, ordinary rank ordering, 2 reset, 10/four-of-a-kind
  clears, required pickup, draw-to-five, and completion.
- Match responses redact face-down tiles, draw-pile contents, opponents'
  setup cards, and opponents' hands.
- Added a real Bearer HTTP transport and a non-production development session
  loader for Matches and Friends. Existing local match display and offline play
  remain available. Apple/Google native SDK enrollment is not implied.
- Converted historical UUID-style development friend codes to opaque
  `XXXX-XXXX` codes and uses that format for new development accounts.

## Evidence

- Complete Go test suite and `go vet ./...`: pass.
- Disposable PostgreSQL integration test: pass. It covers development session
  exchange, refresh rotation and family revocation after reuse, authenticated
  idempotent match creation, invitation acceptance, private setup redaction,
  stale revision rejection, and idempotent turn replay.
- Complete TypeScript suite: 396/396 pass.
- Web lint: pass.
- Production web build: pass, 19 static routes. Capacitor synchronization and
  Android/iOS development builds pass. The APK installed data-preservingly,
  launched, and was verified foreground on the Pixel. The signed iOS app
  installed data-preservingly on the paired iPad; automated launch was denied
  only because the iPad was locked.
- Busted isolated personality calibration: 50 seeds, 600 games, 150 samples
  per opponent, no engine failure. Ralph Nickleby (21 wins) and Herbert Pocket
  (23 wins) remain low outliers versus the cohort; no balance rule was changed.

## Security and limitations

- Apple and Google assertion verification remain unavailable until the native
  SDK/provider enrollment decision. The development provider is accepted only
  when `AUTH_ENABLE_DEV_LOGIN=true` and the client loader is disabled in
  production.
- Access credentials stay in memory; the existing native secure repository is
  the only approved refresh-credential persistence boundary. No browser token
  persistence was added.
- This slice does not implement account linking/deletion, push notifications,
  rematch orchestration, ranked settlement, or online AI execution.
- No AWS action, publication, remote database mutation, resource, or cost was
  created.
- Human review of profile/career/rematch presentation and the new online
  development flow remains device-test work after the iPad is unlocked and a
  development API/player key are explicitly configured.

## Rollback

- Revert the new handlers, HTTP clients, Run Down Go package, and migration
  files before applying them to a shared database.
- After a migration is applied, rollback must be a reviewed forward migration;
  do not delete session or match tables from a populated environment.
- Local/offline games are independent of these tables and remain usable if the
  online loader is disabled.
