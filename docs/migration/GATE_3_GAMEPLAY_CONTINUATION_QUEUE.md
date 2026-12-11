# Gate 3 gameplay continuation queue

Date: 2026-12-11

This queue records the next game-first work after the autonomous unification block. It does not authorize deployment, infrastructure, provider enrollment, or invention of unresolved rules.

## Decision-free implementation queue

1. Move new Word Slide sessions onto the shared local-game repository through the per-mode sequence in `WORD_SLIDE_SHARED_SESSION_ASSESSMENT.md`, while honoring the approved decision not to migrate current-version game data. Preserve every current game mode and first-attempt/posting rule during the cutover.
2. Add bounded strength metrics to the Run Down and Frustration simulators so Beginner/Intermediate/Expert policies can be tuned against repeatable outcomes rather than UI play alone. Difficulty changes may affect decision quality, never hidden information or game rules.
3. Extend the shared Matches metadata contract only when a stable, privacy-safe summary is available from each engine (for example turn/round label). Do not deserialize private hands merely to render the list.
4. Continue extracting presentation-only contracts shared by two or more games—pass-around privacy, AI review/skip, and result actions—without forcing distinct rules into one generic engine.
5. Add browser interaction tests for starting, leaving, and resuming each shared-session game against `LOCAL_GAME_ACCEPTANCE_MATRIX.md`, followed by device acceptance when devices are convenient. Device availability does not block engine work.

## Genuine rule/content blockers

- **Transport Tinesty OPEN-15:** the 12 final versioned 20×20 maps, town layouts, and names are not approved. Fixtures must not be presented as final content.
- **Transport Tinesty OPEN-01:** route-tile identity, legal topology, and graph behavior are not resolved. P1.05 route construction and all dependent economy work must not invent them.
- **Frustration stalemate:** deterministic settlement when stock is empty and only the protected top discard remains is unresolved. The engine must continue surfacing this boundary explicitly.

## Verification baseline

- `npm run test:words`: 188 passing tests.
- `npm run verify:local-games -- 10 250`: 90 Run Down, 90 Busted, 30 Investment Tinesty, and 30 bounded Frustration runs with zero engine failures.
- Repository lint and the 19-route production web build pass.
- No AWS, deployment, publication, or device action is part of this queue.
