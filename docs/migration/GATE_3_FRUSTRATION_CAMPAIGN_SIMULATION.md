# Gate 3 Frustration campaign simulation

Date: 2026-12-11

## Scope

This checkpoint adds a reusable, seeded, headless campaign runner for the approved local Frustration engine. It advances complete computer turns, starts subsequent rounds, validates every serialized state, and proves that all 108 physical tiles remain conserved after every action.

The computer discard policy is now stage-aware: it retains wilds, rank groups needed for sets, and same-color neighbors needed for runs. It also takes a visible discard when that tile is more useful than the weakest tile already held. React remains responsible only for human interaction and pacing.

## Repeatable verification

Run a bounded stress batch from `apps/web`:

```text
npm run simulate:frustration -- 20 250
```

The first argument is the number of seeds. Each seed runs 2-, 3-, and 4-player games. The optional second argument is the per-game computer-turn ceiling. A ceiling result is reported, not treated as corruption: a nine-stage Frustration campaign can be intentionally long. The runner fails immediately on invalid state, duplicate/lost tiles, or unexpected engine errors.

The checkpoint calibration ran 15 games for 500 actions each. All 7,500 turns preserved valid state and all 108 physical tiles; the improved policy advanced games into later rounds. Reporting retains one decimal for average round and includes the maximum round reached so short bounded probes do not hide progress through integer rounding. The focused 20-test Frustration suite and the current complete TypeScript suite pass.

## Explicit boundary

No unapproved stalemate behavior was invented. If the stock is empty and only the protected top discard remains, the engine still reports the unresolved empty-stock stalemate rule explicitly. Long-run computer strength is tuning work, not a rules change.

No dependency, player-facing rule, save version, native device, API, AWS resource, publication, deployment, or cost changed.
