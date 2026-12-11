# Gate 3 game-session hook and Run Down simulation

Date: 2026-12-11

## Shared session integration

The Run Down and Frustration screens now use one `useLocalGameSession` hook for active local-player identity, validated load, native/browser repository selection, lifecycle status, automatic save, resume, and read-only recovery. This removes two independently maintained persistence effects while preserving each game's strict state validator and rules version.

This is the client integration boundary intended for additional current-generation games. Investment Tinesty, Busted, and Word Slide still require game-specific strict validators before they can safely adopt it; their existing behavior was not changed speculatively.

## Run Down computer policy and simulations

Run Down now stores explicit beginner, intermediate, or expert difficulty in its versioned state. Beginner setup exposes weaker reserve tiles, intermediate conserves special values, and expert additionally recognizes immediate four-value clears and valuable large-pile 10 clears. Every policy uses legal public information only.

`npm run simulate:run-down -- 100` runs 100 deterministic seeds for every combination of two, three, or four players and all three difficulties. The verified 900-game campaign produced:

- 900 completed games;
- zero failures or action-limit terminations;
- 99 average computer actions; and
- 175 maximum actions.

The focused automated test keeps a smaller 90-game campaign in the normal suite and fails if a game does not finish or exceeds 500 actions. The simulation work found and prevented a deterministic beginner-policy cycle before release.

## Evidence

- 161 TypeScript tests pass.
- ESLint passes without warnings.
- The repeatable 900-game simulation campaign passes.
- The optimized 19-route production build passes.
- `git diff --check` passes.

No dependency, old-data migration, device action, AWS action, deployment, publication, resource, or cost changed. Run Down rules version `run-down-local-2` intentionally rejects any earlier development-only local save read-only.
