# Gate 1 local profiles and guests

Date: 2026-12-10

Branch: `codex/migrate-word-slide-baseline`

Result: **Verified bounded Gate 1 slice**

## Implementation

- Added a versioned local-player model with stable identifiers, normalized
  display names, active-player selection, and creation/update timestamps.
- Added a transient Guest identity that is never inserted into the saved
  profile list.
- Added a client profile provider and local-player controls in Settings.
- A first run creates one `Player 1` local profile. Existing game saves,
  accomplishments, online posting identity, and preferred animal remain
  untouched and unassociated until their later migrations are defined.
- Malformed local-profile data is preserved and places the app in Guest mode
  with an explicit recovery message. It is not silently reset or overwritten.
- Added `tinesty:local-profiles:v1` to the compatibility inventory, bringing
  the durable-key count to 18.

Historical note: profile deletion, per-profile statistics migration, backup
UI, and SQLite storage were intentionally outside this original slice. Later
approved work now stores profiles in SQLite and permits confirmed profile
removal together with that profile's current-generation local saves and
statistics. Names are generated as adjective + animal, and the animal is the
selectable avatar; typed names remain prohibited.

## Verification evidence

Environment: local devcontainer.

- `npm run test:words --workspace @tinesty/web`: 63 passed, 0 failed. Four new
  tests cover named profiles, transient guests, malformed-data recovery, and
  versioned round trips.
- `npm run lint --workspace @tinesty/web`: exit 0 after moving initialization
  to an asynchronous browser callback required by the React lint policy.
- `npm run build --workspace @tinesty/web`: exit 0 after the lint correction;
  all 14 static pages built.

The pre-existing Node typeless-module warning remains non-failing.

## Resources, costs, and rollback

- No dependency, native schema, device install, service, AWS resource,
  deployment, or cost change occurred.
- The only new runtime state is the versioned local-profile value created when
  the updated app first runs. Reverting the code leaves that isolated value
  unused and does not affect existing saves or preferences.

## Next boundary

Complete shared accessibility/settings foundations: haptics, contrast, reduced
motion, and AI animation preference, preserving existing audio/theme behavior.
