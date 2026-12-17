# Gate 3 Transport Construction Subsidy and advanced local computer play

Date: 2026-12-12

## Boundary completed

Transport rules version `transport-local-26` makes every Construction Subsidy
card playable and expands deterministic local computer strategy without adding
hidden information or a parallel rules path.

- A one-, two-, or three-turn subsidy applies immediately on the turn it is
  played and expires only as that owner's turns end.
- Each active subsidy halves qualifying fictional cash costs. Multiple cards
  stack multiplicatively to 50%, 25%, and 12.5% of the ordinary cost.
- Subsidies apply to shipping/water construction, bridges, direct rail,
  progressive rail conversion, route development, distribution-center
  construction, and terminal/hub upgrades.
- Materials, generic tile purchases, protection, material purchases, ordinary
  acquisition costs, and extra construction-placement fees are unchanged.
- Events retain actual fictional cash paid for recovery. Standard asset value
  uses immutable configured prices, including free Railway Conversion and Route
  Security investment, so discounts do not reduce final asset value.
- Active effects are public; held card identity remains private. Strict replay
  reconstructs physical retirement, regular-card allowance, effect stacking,
  discounted costs, expiry, cash, materials, recovery, and valuation.
- Computer players can use all four enabled non-hostile effects. Expert policy
  can also build direct rail and shipping, acquire exact materials, build
  eligible distribution centers on original town-to-town routes, and upgrade
  facilities through ordinary validated commands.

The AI restriction to original town-to-town supporting routes is a strategy
choice, not a change to human legality. Whether a distribution center may be
built on a DC-to-town branch still requires an explicit economy decision.

## Verification

- `npm run test:words --workspace @tinesty/web`: 339 passing tests.
- Repository web lint passes.
- The 19-route production static build passes.
- Complete Go tests and `go vet ./...` pass in the pinned Go tool container.
- `npm run verify:local-games --workspace @tinesty/web -- 3 100` passes with
  27 Run Down, 27 Busted, 9 Investment Tinesty, 9 bounded Frustration runs, 36
  strict Transport previews, and 12 completed Transport computer games.
- `git diff --check` passes.

No dependency, native/device, API, AWS, publication, deployment, resource, or
cost changed.

## Rollback

Remove Construction Subsidy commands/effects and the expanded computer policy,
restore standard-basis calculations to the prior boundary, and return the
strict preview contract to `transport-local-25`. Existing v26 preview saves are
preserved and fail closed rather than being normalized.
