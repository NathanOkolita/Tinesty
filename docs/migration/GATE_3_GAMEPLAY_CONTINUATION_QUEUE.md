# Gate 3 gameplay continuation queue

Date: 2026-12-11

This queue records the next game-first work after the autonomous unification block. It does not authorize deployment, infrastructure, provider enrollment, or invention of unresolved rules.

## Decision-free implementation queue

1. **Completed:** new Standard, Lightning, and Waterfall sessions use independent strict contracts in the shared local-game repository as recorded in `GATE_3_WORD_SLIDE_SHARED_SESSIONS.md`. Current-version data is not migrated, and app-restored play is permanently unpostable.
2. **Completed:** Run Down and Frustration persist independent Beginner/Intermediate/Expert settings per unique Dickens opponent. A reusable rotated-seat evaluator now measures mixed-level outcomes, tuning uses only legal information, and the in-game shared badge displays difficulty/personality without exposing private state. The current 25-seed calibration is recorded in `GATE_3_PER_SEAT_AI_CONFIGURATION.md`.
3. Extend the shared Matches metadata contract only when a stable, privacy-safe summary is available from each engine (for example turn/round label). Do not deserialize private hands merely to render the list.
4. **Completed:** all four playable local games share the privacy predicate and one accessible pass-the-device panel. Run Down and Frustration share a private-state-safe computer-turn card, while Busted and Investment Tinesty use the same race-safe advancement contract with game-specific visible state. Busted retains its game-specific collapsed prior-roll review inside the shared handoff panel. Game-specific personality behavior and original opponent portraits remain independent follow-up work. See `GATE_3_SHARED_LOCAL_HANDOFF_PANEL.md` and `GATE_3_SHARED_AI_PRESENTATION_COMPLETION.md`.
5. **Completed:** pinned Playwright interaction coverage starts, safely leaves or stops, verifies the shared Matches entry, and resumes Investment Tinesty, Busted, Run Down, Frustration, and all three Word Slide modes against the production static export in portrait phone and tablet viewports. It verifies pass-around privacy where applicable, verifies that one-human games do not ask the player to confirm their own identity, preserves Word Slide's restore-paused fairness boundary, and reads only the save envelope needed to wait for persistence. Physical device acceptance remains useful but does not block engine work. See `GATE_3_LOCAL_GAME_BROWSER_ACCEPTANCE.md` and `GATE_4_WORD_SLIDE_BROWSER_ACCEPTANCE.md`.

## Genuine rule/content blockers

- **Transport Tinesty OPEN-15:** the 12 final versioned 20×20 maps, town layouts, and names are not approved. Fixtures must not be presented as final content.
- **Transport Tinesty OPEN-01:** route-tile identity, legal topology, and graph behavior are not resolved. P1.05 route construction and all dependent economy work must not invent them.
- **Frustration stalemate:** deterministic settlement when stock is empty and only the protected top discard remains is unresolved. The engine must continue surfacing this boundary explicitly.

## Verification baseline

- `npm run test:words`: 224 passing tests.
- `npm run verify:local-games -- 10 250`: 90 Run Down, 90 Busted, 30 Investment Tinesty, and 30 bounded Frustration runs with zero engine failures.
- Repository lint and the 19-route production web build pass.
- No AWS, deployment, publication, or device action is part of this queue.
