# Gate 3 Investment Tinesty draft-20 checkpoint

Date: 2026-12-17
Status: local rule alignment complete; online adapter pending

## Approved decisions

The owner accepted the recommended coordinate-draw, split/merger, optional
endgame, no-eligible-winner, persistent-portfolio, and fictional-capital rules.
The controlling text is `docs/games/INVESTMENT_TINESTY.md`.

## Implemented now

- Advanced the strict local rules/save boundary to
  `investment-dynasty-draft-20`.
- Added an explicit `winner | draw | no-winner` result classification.
- Kept the compatibility `isDraw` field, now true only for a real tied draw.
- Presented a distinct no-winner final result when every final bank is
  negative.
- Prevented an exchanged coordinate from being immediately redrawn as its own
  replacement.
- Retained and reverified the existing globally unique hands, board-only 25%
  duplicate draw pool, split rules, sequential multi-way mergers, permanent
  dynasty slots, and actual-legality optional endgame.

Older draft-19 local saves remain preserved and fail closed under the existing
current-game-data retirement policy; no migration rewrites them.

## Deliberately deferred

The 15-dynasty portfolio, match reservations, higher-capital career bankroll,
online winner/draw/nonwinner settlement, and server command authority require
the Investment server adapter. They are approved contracts, not client-only
features, and were not approximated in local browser state.

## Verification

- Focused Investment engine tests: 37/37 pass.
- Complete TypeScript game suite: 427/427 pass.
- Repository lint: pass.
- Production static build: pass, 20 routes.
- `git diff --check`: pass.

No dependency, database schema, API, native project, device installation, AWS
resource, deployment, publication, or cost changed.
