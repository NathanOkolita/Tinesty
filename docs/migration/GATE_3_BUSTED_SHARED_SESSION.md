# Gate 3: Busted shared local session

Date: 2026-12-11

## Outcome

Busted now uses the same profile-scoped local-game session boundary as Run Down and Frustration. Native builds save through the existing SQLite `game_saves` table and browser development uses the isolated in-memory mock.

The migration adds a strict Busted state validator at the persistence boundary. It verifies the rules version, mode and target, player and turn consistency, the six physical tile positions, rolled faces, kept selections, roll history, carry-over offer, completed-turn summaries, and winner state. Incompatible or corrupt saves are preserved read-only and are not silently repaired or overwritten.

Starting a replacement game requires confirmation when a recoverable game exists. Leaving a running game also requires confirmation. The existing preferred-player-animal setting remains a small local preference and is intentionally not part of the game session.

## Compatibility

The previous `tinesty.high-roller.offline-game.v1` browser value is not deleted or rewritten. The owner previously approved retiring current-version game data rather than migrating it. New Busted games therefore begin in the shared repository without importing the old value.

No Busted scoring, carry-over, computer policy, presentation delay, player roster, or gameplay rule changed in this slice.

## Verification

- 162 TypeScript tests pass.
- Repository lint passes.
- The 19-route production web build passes.
- No dependency, native-device, API, AWS, deployment, resource, or cost changed.

