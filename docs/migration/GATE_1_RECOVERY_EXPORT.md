# Gate 1 preference and profile recovery export

Date: 2026-12-10

Branch: `codex/migrate-word-slide-baseline`

Result: **Verified bounded Gate 1 slice**

## Scope and implementation

- Added a versioned `tinesty-preferences-and-profiles` JSON export contract.
- The export preserves exact raw bytes for eligible local-player and preference
  values, including malformed profile data that may need later recovery.
- Added a Settings action that downloads a date-named recovery file.
- Explicitly excludes all current-version games, scores, accomplishments,
  device/development identifiers, ad cadence, and credentials.

No import UI is included. Safe replacement/import semantics will be implemented
with the authoritative SQLite store rather than mutating legacy browser storage
piecemeal.

## Verification evidence

Environment: local devcontainer.

- `npm run test:words --workspace @tinesty/web`: 70 passed, 0 failed.
- `npm run lint --workspace @tinesty/web`: exit 0.
- `npm run build --workspace @tinesty/web`: exit 0; all 14 static pages built.

The pre-existing Node typeless-module warning remains non-failing.

## Resources, costs, and rollback

- No dependency, schema, native project, device, external service, AWS
  resource, deployment, or cost changed.
- Creating a file is an explicit player action. No existing stored value is
  modified by export.
- Rollback is a Git revert.

## Next boundary

The remaining authoritative-persistence work needs a native SQLite dependency
and schema. That material dependency choice requires owner approval before it
is added.
