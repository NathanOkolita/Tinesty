# Gate 3 Transport local public trading

Date: 2026-12-12

## Outcome

`transport-local-27` implements the approved Merchant/Dynasty public-offer
contract for local play. A player may publish at most three offers containing
only fictional cash, wood, stone, and iron. Both directions must contain value.
Creation, modification, withdrawal, and acceptance occur only on the active
player's turn; acceptance consumes no turn allowance.

Offered assets enter escrow immediately and cannot be spent elsewhere.
Escrowed material continues to consume storage and remains protected if later
capacity shrinks. Every offer has a monotonically increasing version. The first
valid acceptance settles both sides atomically after rechecking balances,
storage, ownership, eligibility, and version. Unaccepted offers release escrow
before final scoring. Gross-wealth projection includes escrow exactly once.

The portrait client exposes create, edit, withdraw, and accept controls in one
collapsible public-trades panel. Public history describes terms without
revealing unrelated private inventories. Local computer players use the same
commands: they publish deterministic material requests, skip unaffordable or
unfavorable offers, accept affordable offers according to difficulty, and
withdraw stale offers. They receive no hidden-information advantage.

The online ranked/casual three-to-one value-ratio rule is intentionally not
applied to local play because the reviewed source scopes it to ranked/casual
competition. Online acceptance and concurrency remain future server-authority
work.

## Verification

- 345 TypeScript engine/library tests pass, including escrow, versioning,
  storage, stale acceptance, strict replay, final release, computer publishing,
  and computer acceptance.
- Repository lint and the 19-route production build pass.
- Complete Go tests and `go vet` pass.
- The three-seed unified local simulator completes 27 Run Down, 27 Busted,
  nine Investment Tinesty, nine bounded Frustration, 36 strict Transport map
  previews, and 12 completed Transport games with no engine failure.
- `git diff --check` passes for the affected boundary.

No dependency, native project, device, API endpoint, AWS resource, deployment,
publication, or cost changed.

## Rollback

Source rollback removes the public-trade state/events/commands/UI and returns
the local rules version to `transport-local-26`. Existing v27 preview saves
must remain preserved and fail closed; they must not be normalized to v26.
