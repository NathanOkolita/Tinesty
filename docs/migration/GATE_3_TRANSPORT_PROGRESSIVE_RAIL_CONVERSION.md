# Gate 3 Transport progressive rail conversion

Date: 2026-12-12

## Scope

This decision-free slice implements the approved progressive road-to-rail
conversion boundary for completed local routes and advances the strict preview
contract to `transport-local-9`. Currency remains fictional and non-redeemable.

## Implementation

- Completed owned road routes expose per-cell conversion options. Ordinary land
  cells convert individually; all occupied cells in one declared bridge span
  convert atomically.
- Every converted cell costs $500 and one of six development moves. Merchant
  and Dynasty also spend two stone and two iron per cell. Eligibility fails
  closed before any partial mutation.
- Per-cell mode records and conversion events persist in the local save. Strict
  replay independently checks route ownership/status, topology, atomic bridge
  membership, affordability, exact cost, uniqueness, and allowance use.
- Partial conversion is visible but continues using road economics. Only a
  route whose complete physical path is rail doubles route revenue, triples
  endpoint production, and pays $75 maintenance per cell.
- The latest conversion remains a reversible draft action. Undo removes only
  its mode records and refunds exact fictional cash, materials, and development
  moves.
- The portrait route panel reports conversion progress and available actions;
  rail cells receive a mode-specific visual and accessible label. Turn details,
  history, the in-app guide, and rules text describe the live boundary.
- Conversion is limited to operational routes. This prevents later unfinished-
  route joining from orphaning per-route mode records before severing and
  reconnection commands define their own mode-record migration.

## Verification

- Five focused rail tests cover progressive economics, exact undo, resource
  costs, unfinished-route exclusion, and atomic multi-cell bridge conversion.
- `npm run test:words -w @tinesty/web`: 283 tests pass.
- Complete Go tests and `go vet ./...` pass with shared v9 cost/version parity.
- Repository lint and the 19-route production build pass.
- The focused Transport Merchant production-export flow passes on portrait
  phone and tablet.

## Compatibility and rollback

No database schema changed. Earlier preview saves remain preserved and fail
closed because the rules version is immutable. Rollback removes the conversion
action/event/cell-mode state and returns the rules contract to v8; v9 saves must
remain untouched and unreadable by the older validator.

## Resource and cost impact

No dependency, native project, API, AWS resource, deployment, publication,
external service, or real cost changed.

## Next work

The next decision-free Transport layers are shipping construction/economy and
distribution-center/facility behavior, followed by protection/cards,
acquisitions/trading, complete scoring/endgame, and deterministic computer play.
