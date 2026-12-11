# Gate 3: Busted engine simulation

Date: 2026-12-11

## Outcome

Busted computer decisions no longer live inside React timers. The engine now
owns one-step computer advancement for carry-over decisions, reveals, scoring
selection, banking, and bust completion. The screen still controls presentation
delays and the dismissible review, but it renders the engine's result instead of
implementing a second rules path.

This also fixes an exact-score edge case: when every valid scoring selection
would exceed the target, a computer now takes the scoring selection and busts
through the normal rule. Previously it could remain on a fully revealed rack
without making progress.

A seeded, all-computer simulator covers Fast, Normal, and Extended games with
2, 4, and 8 players. The checked-in command is:

```sh
npm run simulate:busted -- 100
```

The 100-seed campaign ran 900 complete games with zero failures. Games averaged
313 engine decisions and 71 turns; the maximums were 1,037 decisions and 370
turns. These figures are regression and early balance evidence, not a final
claim that game length or computer strategy is tuned.

The unified library's native save-summary query was also narrowed to metadata
columns only, matching the already-enforced browser boundary.

## Verification

- 176 TypeScript tests pass, including exact-target AI behavior and seeded
  completion across all supported lengths and representative player counts.
- Repository lint passes.
- No dependency, player-facing rule, save version, device, API, AWS,
  publication, deployment, resource, or cost changed.

