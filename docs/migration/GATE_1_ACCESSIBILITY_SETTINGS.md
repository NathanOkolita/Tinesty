# Gate 1 accessibility and feedback settings

Date: 2026-12-10

Branch: `codex/migrate-word-slide-baseline`

Result: **Verified bounded Gate 1 slice**

## Scope and implementation

- Added shared preferences for haptics, high contrast, reduced motion, and AI
  presentation speed (`1x`, `2x`, `4x`, or instant).
- Preserved current audio and color-theme behavior. Reduced motion initially
  follows the device preference until a player explicitly chooses a value.
- Word-completion vibration now respects the haptics preference.
- High-contrast and reduced-motion settings are exposed through app-level data
  attributes so current and future games receive the same presentation policy.
- Centralized all four new durable preference keys in the storage compatibility
  inventory.

AI speed is a shared preference contract. Existing games keep their current
computer-turn timing until each game's presentation layer adopts the contract;
this slice does not silently alter game rules or turn sequencing.

## Current-version data retirement decision

The owner explicitly waived migration of game data created by the current
pre-foundation versions. Word Slide statistics/accomplishments and the current
Investment Tinesty and Busted offline saves are marked `retire` and excluded
from the future manual-backup payload. Preferences and local player settings
remain eligible for import and backup.

This classification does not delete or disable current data. Existing builds
continue to read their current values until the persistence cutover. Retirement
occurs only when the new authoritative store replaces those implementations.

## Verification evidence

Environment: local devcontainer.

- `npm run test:words --workspace @tinesty/web`: 65 passed, 0 failed.
- `npm run lint --workspace @tinesty/web`: exit 0.
- `npm run build --workspace @tinesty/web`: exit 0; all 14 static pages built.

The pre-existing Node typeless-module warning remains non-failing.

## Resources, costs, and rollback

- No dependency, schema, native project, mobile device, external service, AWS
  resource, deployment, or cost changed.
- Rollback is a Git revert. No stored data was moved or deleted.

## Next boundary

Add the approved shared Dickens AI roster and reusable presentation primitives,
then define a preference/profile-only recovery export. Native SQLite dependency
selection remains a separate material decision.
