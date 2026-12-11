# Gate 3: shared local result surface

Date: 2026-12-11

## Outcome

Run Down and Frustration now use one portrait-safe, accessible local result
surface. It provides consistent safe-area spacing, result announcement,
celebration treatment, headline hierarchy, and action placement while leaving
each engine in control of its standings and transitions.

Run Down retains place/remaining-tile results and New game. Frustration retains
stage/score standings, Deal next round for round settlement, Game setup, and a
trophy only for a completed game. No scoring, stage, winner, save, or computer
behavior changed.

This component is intentionally presentation-only. Busted and Investment
Tinesty retain their current specialized overlays until their result workflows
can adopt it without obscuring required roll/financial detail.

## Verification

- The previously verified 182-test TypeScript suite remains green for the
  underlying engines.
- Focused component lint passes.
- The 19-route production web build and TypeScript check pass.
- No dependency, gameplay rule, persistence, device, API, AWS, publication,
  deployment, resource, or cost changed.

