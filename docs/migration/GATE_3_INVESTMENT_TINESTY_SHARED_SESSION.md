# Gate 3: Investment Tinesty shared local session

Date: 2026-12-11

## Outcome

Investment Tinesty now uses the shared profile-scoped local-game session repository already used by Run Down, Frustration, and Busted. Native builds persist through the existing SQLite `game_saves` table; browser development uses the isolated browser mock.

The new persistence validator accepts only the current rules version and offline game shape. It verifies player and turn identity, globally unique hand coordinates, board coordinates and dynasty references, dynasty slots and colors, tile-to-board membership, stock-share conservation, turn history, pending founding/merger/split/purchase/end phases, merger summaries, and final results. Incompatible or corrupt saves are preserved read-only instead of being upgraded or repaired during resume.

Creating a replacement game requires confirmation when an unfinished save exists. Leaving an unfinished game confirms that it can be resumed. Resume availability is based on the active local player, so separate local profiles no longer overwrite one global Investment Tinesty save.

## Compatibility

The historical `tinesty.investment-dynasty.offline-game.v1` value remains untouched and is not imported, consistent with the owner's approved retirement of current-version game data. Preferred animal and guided-prompt preferences remain in their existing preference keys.

No Investment Tinesty gameplay rule, computer decision, setup option, or visual board behavior changed.

## Verification

- 163 TypeScript tests pass, including strict validator rejection cases.
- Repository lint passes.
- The 19-route production web build passes.
- No dependency, native-device, API, AWS, deployment, resource, or cost changed.

