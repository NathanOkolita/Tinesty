# Gate 1 authoritative native preference repository

Date: 2026-12-10

## Scope

This bounded checkpoint moves supported Android/iOS preferences from the
compatibility source to the schema-versioned SQLite store. It does not migrate
or delete current-version games, scores, accomplishments, identifiers, or ad
state.

## Behavior

- Native startup reads typed preference rows from SQLite only after the
  compatibility importer and local-profile repository are ready.
- Values are validated against the existing preference contract before they
  can reach application state.
- Each edit commits and closes SQLite first. Only a successful commit refreshes
  the exact historical browser-storage value and the visible React state.
- Restoring board, tile, and button colors is one database transaction.
- Browser development continues to use browser storage as its local mock.
- Invalid native values are not reset or overwritten. Safe defaults are shown,
  preference edits are disabled, and Settings displays an explicit recovery
  warning. The rollback mirror remains intact.

## Evidence

- 86 TypeScript tests pass, including typed/raw conversion, supported-row
  filtering, and invalid-value rejection.
- Full client lint passes.
- The optimized 14-route production build passes.
- `npx cap copy android` and `npx cap copy ios` pass with the verified bundle.

Native-device importer, corruption, and rollback acceptance remains a separate
checkpoint. No application was installed, no AWS call was made, and no
infrastructure or deployment was changed.
