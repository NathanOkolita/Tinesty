# Gate 3 Transport non-hostile card effects

Date: 2026-12-12

## Outcome

Transport Tinesty rules version `transport-local-23` makes the first two exact,
immediate, non-hostile card effects playable without inventing pending-action
or timed-effect semantics.

## Railway Conversion

- An eligible held card may target any completed owned land route that is not
  already fully railway.
- Every remaining road cell converts atomically to rail, including declared
  bridge cells. Existing infrastructure level and protection remain unchanged.
- The conversion consumes no cash, materials, development moves, or primary
  action. The card retires and the turn's regular-card allowance is consumed.

## Route Security

- The six- or nine-cell variant may target a completed owned route only when
  all remaining unprotected cells fit its stated limit.
- Preprotected cells do not count. The play protects every remaining cell and
  can never leave a partial result.
- The play consumes no cash, materials, development moves, or primary action.
  The card retires and the regular-card allowance is consumed.

## Safety and verification

- Newly drawn cards cannot play until the player's next own turn, and only one
  regular card may be played per turn.
- Strict replay verifies ownership, eligibility, exact target cells, card
  retirement, hand conservation, and resulting mode/protection projection.
- The private panel exposes target buttons only for currently legal routes.
  Unsupported effects remain visibly unavailable.
- All 330 TypeScript tests, lint, the 19-route production build, complete Go
  suite and vet pass. Tests cover both free effects, allowances, retirement,
  forged-cell rejection, and double-play rejection.
- No dependency, native/device installation, API, AWS, deployment, or cost
  changed.
