# Gate 3 shared local handoff panel

Date: 2026-12-12

## Outcome

Investment Tinesty, Busted, Run Down, and Frustration now render pass-around
privacy confirmation through one accessible `LocalHumanHandoffPanel`. The
existing shared predicate still suppresses confirmation when only one local
human is playing and never exposes a computer hand.

The shared panel owns the dialog semantics, active-player heading, privacy
description, confirmation action, keyboard focus styling, and common portrait
layout. Each game retains only the content that is genuinely different:

- Investment Tinesty keeps its turn/interaction key and covers board decisions;
- Busted keeps the previous player's collapsed roll-and-keep review;
- Run Down uses the panel for both private reserve selection and regular turns;
- Frustration retains its round-and-turn label and fuchsia accent.

The refactor does not change game state, turn order, random streams, persistence,
AI policy, or rules versions. It adds no dependency and does not migrate saved
data.

## Documentation correction

The local acceptance matrix now reflects the approved Frustration final-tile
rule: a player may go out either by legally playing the last tile onto the table
or by discarding it. The earlier “final-tile retention” phrase was stale.

## Verification

- `npm run test:words --workspace @tinesty/web`: 235 tests pass.
- `npm run lint --workspace @tinesty/web`: passes.
- `npm run build --workspace @tinesty/web`: passes with all 19 static routes.

No infrastructure, network, deployment, native project, dependency, or device
state changed in this checkpoint.
