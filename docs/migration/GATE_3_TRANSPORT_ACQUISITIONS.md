# Gate 3 Transport acquisitions

Date: 2026-12-13

## Outcome

`transport-local-31` implements the approved local acquisition boundary for
Merchant and Dynasty matches. Transport Tinesty is now truthfully listed as a
playable preview rather than a setup-only foundation.

## Implemented rules

- A player may initiate one ordinary completed-route acquisition per match
  from an eligible shared-town or distribution-center foothold. It uses the
  primary action and reserves four times the route's current asset value.
- Eligible Hostile Takeover and Corporate Takeover cards may target completed
  routes of at most nine occupied cells. Corporate Takeover may also target a
  competitor distribution center reached by the attacker's completed direct
  route.
- Initiation fixes the target, defender, foothold, price, and card. The target
  is locked until the defender receives normal income and resolves the pending
  batch before regular play.
- One eligible reactive Legal Protection card blocks the entire pending batch.
  Ordinary reserved cash is refunded, while the ordinary allowance and attack
  cards remain spent.
- A successful transfer preserves physical route investment, modes, levels,
  and independent facility ownership. Route protection is removed. Facility
  takeover cancels decommissioning. Storage is recomputed and deterministic
  overflow is sold under the existing rule.
- Acquired assets receive three rounds of acquisition immunity. Takeover cards
  cannot target a player who already completed their final regular turn.
- Pending assets reject development, protection, conversion, recovery,
  repositioning, facility construction, facility upgrades, and
  decommissioning until resolution.

All initiation, defense, transfer, cash, protection, immunity, inventory, and
overflow consequences participate in strict committed-event replay.

## Player and computer experience

- Selecting an eligible competitor route exposes ordinary and held-card
  acquisition choices with the fixed price or the first blocking reason.
- Corporate Takeover exposes eligible distribution-center targets.
- The defense screen identifies every pending lawyer or acquisition action and
  offers reactive protection when held.
- Active acquisition immunity is visible with its owner, asset, and expiry
  round.
- Deterministic computer players use eligible Hostile and Corporate Takeover
  cards through the same validated commands. Ordinary computer acquisition is
  intentionally deferred until its economic strategy is calibrated.
- The bundled guide and action-card copy describe the implemented effects.

## Verification

- 372 TypeScript tests pass, including seven focused acquisition cases and
  strict replay.
- Web lint passes.
- The 19-route production build passes.
- The complete Go suite passes with the shared `transport-local-31` version.
- A one-seed, 216-game Transport matrix completes with zero engine failures and
  an average of 244 validated actions.
- The unified one-seed verifier completes Run Down, Busted, Investment Tinesty,
  bounded Frustration, all 12 Transport map previews, and four completed
  Transport games with zero engine failures.

No dependency, native package, device installation, API, AWS, publication,
deployment, resource, or cost changed.
