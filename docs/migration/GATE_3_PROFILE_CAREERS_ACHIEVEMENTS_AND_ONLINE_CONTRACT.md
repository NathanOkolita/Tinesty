# Gate 3 — profile careers, achievements, lifecycle, and online contract

Date: 2026-12-14

## Scope

This checkpoint advances approved shared-platform work without changing game rules, enabling authentication, deploying infrastructure, or creating AWS cost.

## Delivered

- Every human seat in Busted, Run Down, Frustration, Investment Tinesty, and Transport Tinesty can bind to a distinct saved local profile during setup.
- A saved-profile seat uses that profile's generated name and avatar. Setup cannot silently mutate that identity; switching back to a generated pass-around seat creates a fresh generated identity.
- Terminal results are attributed idempotently to each bound human profile. A single unbound human still falls back to the active profile; a multi-human game never guesses an unbound seat's owner.
- Added permanent positive game achievements for exact Busted wins, empty-reserve Run Down wins, Frustration stage-nine wins, top-dynasty Investment wins, and network-leading Transport wins.
- All five multiplayer games share the same same-setup rematch and change-setup result actions.
- Added matching provider-neutral TypeScript and Go contracts for asynchronous matches, optimistic turn submission, careers, friends, and invitations.
- Added a non-destructive PostgreSQL migration for versioned match state, participants, compact turn history, careers, and achievement awards.

## Online boundary

The contract requires immutable `rulesVersion`, optimistic `expectedRevision`, and idempotency keys. Public player values remain limited to generated player ID, display name, and avatar. No email, password, phone, provider assertion, access token, or refresh token is persisted by the platform tables.

No HTTP handler is exposed yet. Authentication runtime, authorization, provider assertion verification, refresh rotation, live client orchestration, and online game-engine command validation remain intentionally blocked behind their existing gates. Access tokens are accepted only as caller-supplied, memory-only transport arguments in the client boundary.

## Verification

- Complete TypeScript engine/client suite: 392 passing tests.
- Complete Go suite: passing.
- ESLint: passing.
- Production static build: passing, 19 routes.
- Portrait lifecycle acceptance: 32 passing phone/tablet cases covering local game start/resume/leave, single-human handoff bypass, Back behavior, profile isolation, and corrupt-save recovery.
- The complete migration set applied successfully to a disposable local PostgreSQL database; all seven `platform_*` tables were verified and the disposable database was removed.
- Capacitor synchronization and both native builds pass. The Android APK installed data-preservingly, launched, and was confirmed foreground on the connected Pixel. The signed iOS app installed on the paired iPad; automated launch was denied only because the iPad was locked.
- Playwright's local web-server startup allowance is 300 seconds so a clean export is not killed on slower workstations; individual gameplay tests retain their strict 30-second timeout.

## Resource and cost impact

- No AWS request, resource, service, deployment, publication, or cost.
- No dependency or lockfile change.
- One local disposable PostgreSQL validation database was created and removed.

## Rollback

- Remove the new contract modules and unapplied `20261214190000_multigame_platform.sql` migration.
- Remove per-seat profile selectors and return game result hooks to the active-profile-only behavior.
- Existing career rows remain isolated by metric and receipt keys and do not require destructive cleanup.
- Once the PostgreSQL migration is applied outside disposable validation, use a forward compensating migration rather than editing or deleting the applied migration.

## Remaining acceptance

- Human visual, screen-reader, and external-keyboard review of profile selectors, career cards, and result actions.
- Live online implementation only after the paused authentication and authorization work is explicitly resumed.
- Larger Busted playtest evidence before changing Ralph Nickleby's personality again; the current bounded policy is retained to avoid tuning to five seeds.
