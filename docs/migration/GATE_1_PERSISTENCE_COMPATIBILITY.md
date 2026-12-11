# Gate 1 persistence compatibility boundary

Date: 2026-12-10

Branch: `codex/migrate-word-slide-baseline`

Result: **Verified bounded Gate 1 slice; no data migration performed**

## Scope and implementation

- Inventoried and centralized all 17 durable browser-storage keys currently
  used by the imported client, plus the session-only splash key.
- Preserved every literal compatibility identifier, including historical
  `word-shuffle`, `word-slide`, `investment-dynasty`, and `high-roller` names.
- Added storage classifications for structured data, preferences, device state,
  and development identifiers.
- Added an exact-raw-value snapshot contract for a future SQLite importer. It
  does not parse, normalize, move, overwrite, or remove source values.
- Initially marked only development/player-request identifiers and ad cadence
  as excluded from future manual backups. A later explicit owner decision
  supersedes that initial classification for current-version game data:
  offline saves and Word Slide statistics/accomplishments may retire and are
  excluded from the future backup payload. Preferences and local-player
  settings remain eligible.
- Updated current call sites to use the centralized constants without changing
  read/write timing or behavior.

Native SQLite is still the approved authoritative target. This slice does not
select or add a SQLite dependency and does not claim migration completion.

## Verification evidence

Environment: local devcontainer.

- `npm run test:words --workspace @tinesty/web`: 59 passed, 0 failed. Three new
  tests cover key uniqueness/literal compatibility, exact malformed-data
  preservation, and manual-backup exclusions.
- `npm run lint --workspace @tinesty/web`: exit 0.
- `npm run build --workspace @tinesty/web`: exit 0; all 14 static pages built.
- The first test invocation found an extensionless Node test import. The import
  was corrected and the complete suite rerun successfully.

The pre-existing Node typeless-module warning remains non-failing.

## Resources, costs, and rollback

- No stored value, dependency, schema, native project, device, external
  service, AWS resource, deployment, or cost changed.
- Rollback is a Git revert. No data rollback is necessary because no data was
  migrated.

## Next boundary

Local human-profile/guest models and shared settings types were completed in
later Gate 1 slices. SQLite driver selection and preference/profile import
remain separate work. Current-version game-data conversion is no longer
required, but source values remain untouched until cutover.
