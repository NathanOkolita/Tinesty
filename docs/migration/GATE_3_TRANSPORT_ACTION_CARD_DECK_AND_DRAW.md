# Gate 3 Transport action-card deck and draw

Date: 2026-12-12

## Boundary

Transport Tinesty rules version `transport-local-22` implements the approved
Merchant/Dynasty card inventory and irreversible private draw boundary. It does
not implement or pretend to implement card effects whose timing and hostile
resolution still depend on later contracts.

## Implemented

- One shared TypeScript/Go fixture defines exactly 22 variants and 45 physical
  card instances with the approved names, variants, and copy counts.
- Merchant and Dynasty setup deterministically shuffle that fixed deck through
  the isolated saved `cards` random stream. Pioneer has no deck.
- Drawing consumes the entire primary action, is limited to one available
  primary action, enforces a three-card hand cap, and fails closed when the deck
  is empty.
- Each held card records its draw turn so the later effect engine can enforce
  beginning-of-next-own-turn eligibility without inference.
- Card identities are private in the active player's pass-around view. Public
  history records only that a card was drawn; public setup/details expose only
  hand/deck counts.
- Strict validation replays each draw against the immutable shuffled order and
  verifies conservation across undrawn, held, and retired zones. Reordering,
  duplication, substitution, wrong-turn draws, and Pioneer cards fail closed.
- The baseline computer adapter may draw only when it has no selected primary
  construction action and has legal hand/deck capacity. It receives no card
  identity advantage and cannot play effects in this checkpoint.

## Verification

- All 328 TypeScript tests pass, including shared catalog parity, deterministic
  stream isolation, draw replay, primary-action use, Pioneer exclusion, hand
  cap, and tamper rejection.
- Lint, the 19-route production build, complete Go suite and vet pass.
- The existing four focused Transport lifecycle/material checks and two new
  private-draw checks pass across portrait phone and tablet.

## Deferred honestly

- Card play/effects, timed-effect expiry, reactive defense, acquisitions,
  target locks, and hostile settlement remain outside this boundary.
- No dependency, native/device installation, API, AWS, deployment, or cost
  changed.
