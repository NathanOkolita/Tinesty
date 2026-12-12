# Gate 3 gameplay continuation queue

Date: 2026-12-11

This queue records the next game-first work after the autonomous unification block. It does not authorize deployment, infrastructure, provider enrollment, or invention of unresolved rules.

## Decision-free implementation queue

1. **Completed:** new Standard, Lightning, and Waterfall sessions use independent strict contracts in the shared local-game repository as recorded in `GATE_3_WORD_SLIDE_SHARED_SESSIONS.md`. Current-version data is not migrated, and app-restored play is permanently unpostable.
2. **Completed:** Run Down and Frustration persist independent Beginner/Intermediate/Expert settings per unique Dickens opponent. A reusable rotated-seat evaluator now measures mixed-level outcomes, tuning uses only legal information, and the in-game shared badge displays difficulty/personality without exposing private state. The current 25-seed calibration is recorded in `GATE_3_PER_SEAT_AI_CONFIGURATION.md`.
3. Extend the shared Matches metadata contract only when a stable, privacy-safe summary is available from each engine (for example turn/round label). Do not deserialize private hands merely to render the list.
4. **In progress:** Run Down and Frustration now share a private-state-safe computer-turn card and **Play now** control that skips only presentation delay. Continue extracting post-turn review and pass-around contracts only where two games genuinely share them. Game-specific personality behavior and original opponent portraits remain independent follow-up work. See `GATE_3_SHARED_AI_TURN_PRESENTATION.md`.
5. Add browser interaction tests for starting, leaving, and resuming each shared-session game against `LOCAL_GAME_ACCEPTANCE_MATRIX.md`, followed by device acceptance when devices are convenient. Device availability does not block engine work.

## Genuine rule/content blockers

- **Transport Tinesty OPEN-15:** the 12 final versioned 20×20 maps, town layouts, and names are not approved. Fixtures must not be presented as final content.
- **Transport Tinesty OPEN-01:** route-tile identity, legal topology, and graph behavior are not resolved. P1.05 route construction and all dependent economy work must not invent them.
- **Frustration stalemate:** deterministic settlement when stock is empty and only the protected top discard remains is unresolved. The engine must continue surfacing this boundary explicitly.

## Verification baseline

- `npm run test:words`: 224 passing tests.
- `npm run verify:local-games -- 10 250`: 90 Run Down, 90 Busted, 30 Investment Tinesty, and 30 bounded Frustration runs with zero engine failures.
- Repository lint and the 19-route production web build pass.
- No AWS, deployment, publication, or device action is part of this queue.
