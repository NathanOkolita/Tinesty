# Gate 1 AI roster and shared panels

Date: 2026-12-10

Branch: `codex/migrate-word-slide-baseline`

Result: **Verified bounded Gate 1 slice**

## Scope and implementation

- Added the approved twelve-character Dickens AI roster with stable slug IDs,
  display names, and independent personality labels.
- Added deterministic roster lookup and seat assignment. Newly created offline
  Investment Tinesty and Busted games now use Dickens names instead of generic
  computer-seat labels.
- Preserved existing player IDs, rules, random behavior, AI decisions, and save
  shapes. Existing current-version saves remain readable and are not rewritten.
- Added a reusable accessible collapsible-panel component and adopted it for
  the primary game-details, rules, and turn-history panels in Investment
  Tinesty and the rules panels in Busted.

Portrait art, difficulty selection, and game-specific personality behavior are
separate future work. The roster contract does not claim those features exist.

## Verification evidence

Environment: local devcontainer.

- `npm run test:words --workspace @tinesty/web`: 67 passed, 0 failed.
- `npm run lint --workspace @tinesty/web`: exit 0.
- `npm run build --workspace @tinesty/web`: exit 0; all 14 static pages built.

The pre-existing Node typeless-module warning remains non-failing.

## Resources, costs, and rollback

- No dependency, persistence schema, native project, device, external service,
  AWS resource, deployment, or cost changed.
- Rollback is a Git revert. No stored data was migrated or deleted.

## Next boundary

Define and verify a versioned, preference/profile-only recovery export. Native
SQLite dependency selection remains a separate material decision.
