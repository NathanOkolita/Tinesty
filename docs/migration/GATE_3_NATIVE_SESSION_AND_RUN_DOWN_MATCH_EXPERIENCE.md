# Gate 3 — native session and Run Down match experience

Date: 2026-12-15
Status: implemented and locally verified; two-device online acceptance pending

## Outcome

Tinesty now has one shared online-session provider for every game. Access
credentials remain in process memory. Rotating refresh credentials are written
only to the approved native Keychain/Keystore repository; browser development
may use an explicitly configured ephemeral development identity and never
persists credentials.

The shared Matches and Friends surfaces now support private friend-code
requests, incoming acceptance or decline, outgoing status, private Run Down
match creation, invitation acceptance or decline, active match loading,
optimistic revision conflicts, completion, positive-only career totals, and a
same-roster rematch. Run Down is the first server-authoritative game adapter.
The other five games retain their verified local behavior and can reuse the
same session, friend, lobby, match, career, and rematch contracts after each
game-specific authoritative rules adapter is independently implemented and
tested.

## Privacy and integrity

- Hidden Run Down tiles are selected by an opaque position command. Their tile
  identifiers and values are never sent before reveal.
- Setup hands and ordinary hands remain visible only to their owner.
- Every committed action carries an expected revision and idempotency key. A
  conflict reloads the authoritative state instead of replaying an assumed
  client move.
- Terminal career settlement occurs in the same PostgreSQL transaction that
  marks the match complete. It records only games completed and wins.
- Friend request reads return only pending private connection metadata. They
  expose no provider PII or credentials.
- Apple and Google buttons remain unavailable until native SDK selection,
  provider enrollment, assertion verification, and nonce binding are approved.

## Shared cross-game boundary

The following work is complete once for the platform: native session lifecycle,
Bearer transport, friend requests, match list/detail presentation, invitation
decisions, revision conflict handling, result container, career loading, and
rematch creation. A game becomes online-capable only after it supplies a
version-pinned server engine, private per-viewer projection, command decoder,
terminal-result projection, and settlement tests. Historical Word Slide online
behavior is not an authority for those adapters.

## Verification

- All 399 TypeScript tests, lint, the 20-route production build, complete Go
  suite, Go vet, and disposable PostgreSQL integration pass.
- PostgreSQL integration covers refresh rotation/reuse revocation, match create
  idempotency, invitation acceptance, private setup projection, stale revisions,
  turn idempotency, pending friend request reads, acceptance, and friendship.
- Capacitor synchronization and Android/iOS builds pass. The APK installed
  data-preservingly and launched foreground in portrait on the Pixel. The
  signed iOS app installed data-preservingly on the paired iPad; automated
  launch was denied because the device was locked.
- A true two-device online turn exchange remains pending a device-reachable
  development API and two distinct development identities. No remote backend
  was deployed or enabled for this test.

## Resources and rollback

No AWS action, deployment, publication, resource, or cost is authorized or
performed. Local database rows created by the disposable integration test are
test-only. Before any shared migration application, rollback is source reversion.
After application, corrections require a reviewed forward migration; do not
drop populated session, match, career, or friendship tables.
