# Gate 1 local retention and selective reset

Date: 2026-12-10

Branch: `codex/migrate-word-slide-baseline`

Result: **Implemented and locally verified; destructive device acceptance pending**

## Approved policy

- Completed local games are retained for 30, 90, 180, or 365 days, or forever.
- The default is 365 days.
- Automatic cleanup deletes only `completed` and `abandoned` game-save rows
  older than the selected cutoff.
- Active games, lifetime statistics, achievements, profiles, preferences, and
  assets are never automatically deleted.
- Settings provides separately confirmed actions for completed games,
  statistics/achievements, preferences, and local profiles.

## Reset safeguards

- Completed-game reset cannot match active saves.
- Statistics reset is separate from game deletion.
- Preference reset deletes only the supported device-preference keys; local
  profiles and all game/statistic rows remain.
- Local-player reset retains every profile referenced by an active save or any
  lifetime statistic, creates a fresh `Player 1`, and updates the active-player
  selection in the same transaction.
- Every reset requires an explicit irreversible confirmation.

Current pre-foundation browser game data remains outside the new SQLite reset
contract under the owner's earlier migration waiver.

## Verification

- 96 TypeScript tests pass, including default/allowed retention values,
  deterministic cutoffs, active-save protection SQL, lifetime-statistic profile
  protection, and preference-mirror isolation.
- Full lint and the optimized 14-route production build pass.
- Android and iOS Capacitor copies and native builds pass.
- The update was installed over the existing app on both the Pixel and iPad;
  both apps launched, and Android emitted no SQLite, JavaScript, or runtime
  startup error.

No destructive reset was executed on either physical device. Physical seeded-
data acceptance remains before this behavior is release-ready.

## Resources and rollback

- No schema version, dependency, AWS resource, remote service, deployment, or
  cost changed.
- Code rollback is a Git revert.
