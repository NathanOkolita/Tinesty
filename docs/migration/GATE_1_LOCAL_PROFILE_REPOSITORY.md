# Gate 1 authoritative local-profile repository

Date: 2026-12-10

Branch: `codex/migrate-word-slide-baseline`

Result: **Implemented and locally verified; native-device acceptance pending**

## Scope and behavior

Named local profiles now use SQLite as their authoritative native repository.
After compatibility import, native startup reads and validates profiles plus
the active selection from SQLite. Browser development continues to use the
compatibility store.

On native profile creation or selection, the app:

1. opens SQLite on demand;
2. commits all profile rows and active selection in one transaction;
3. closes/releases SQLite; and
4. updates the retained browser-storage mirror only after the SQLite commit.

The mirror is preserved for rollback and recovery. Existing games, scores,
accomplishments, and identifiers remain outside SQLite and are not modified.

If native profile rows or the active selection are inconsistent, the app keeps
the recovery copy unchanged, activates Guest, disables profile editing, and
shows an explicit recovery message. An unrelated malformed preference does not
make otherwise valid profiles unavailable; its separate import remains
retryable.

## Verification

- TypeScript tests: 83 passed, 0 failed.
- Repository tests cover valid row conversion, empty initialization, corrupt
  active selection, and corrupt profile recovery.
- Lint: exit 0.
- Production build: exit 0; all 14 static pages generated.
- Android and iOS native web-asset copies: exit 0.
- `git diff --check`: exit 0.

Native plugin compilation is retained from the SQLite foundation checkpoint.
No device installation, AWS action, deployment, or resource/cost change
occurred. A real-device create/select/relaunch/corruption exercise remains part
of native acceptance.

## Next work

Create the equivalent typed SQLite preference repository, then make native
preference reads and writes authoritative while retaining the rollback mirror.
After both repositories pass device acceptance, document the cutover/rollback
procedure and add native recovery import support.

