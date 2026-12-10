# Migration of existing project
Target: NathanOkolita/tinesty. Audit on 2026-12-10 confirmed that the local Word Slide working tree contains the application source but has no commits, and its configured GitHub origin has no refs. The Tinesty planning repository has a clean seven-commit history. Preserve the Word Slide directory as the recovery copy.

1. On development machine inspect both repositories: git remote -v, git status, git branch, git log, paths, untracked files and existing rulebooks. Do not discard anything. Preserve local uncommitted changes with an approved backup approach.
2. Identify source commit(s), original 2026-12-08/09 handoff archives, complete Transport source and old game rules. Bring historical docs in under docs/source/ with version/date and hash; do not let old AGENTS override root AGENTS.
3. Propose integration method preserving existing commit history, source files and working tests. Options include importing source history into a migration branch and merging with the independent specification history, or retaining existing project history and bringing specs in via a separate branch. Do not blindly use unrelated-history merges, reset, force-push or rename public IDs. Decide with owner after audit.
4. After approval, integrate on a branch, retain original repository and backups, resolve file collisions explicitly, run local baseline and regression tests, document migration results. Review before merging.
5. Preserve native app IDs and save formats where practical; any required compatibility migration needs evidence. Remove hosted web deployment scope, not local React tooling. Do not run legacy AWS scaffold: newer infrastructure decisions supersede it.
6. No secrets, credentials, tokens, signing keys or sensitive configs in Git. Never provision or deploy as part of source migration.

## Gate status

- Read-only audit: complete.
- Gate 0A authority recovery: complete and committed as `83d3960` on `codex/migrate-word-slide-baseline`.
- Gate 0B source import: complete. Exactly 240 SHA-256-addressed source files were copied to their approved destinations, verified byte-for-byte, and preserved as one provenance baseline because no Word Slide commit history exists to merge. Superseded infrastructure is guarded under `infra/legacy`.
- Gate 0C baseline verification: complete. Go tests, 52 TypeScript tests, lint, and the retained production build pass. The npm audit reports 17 findings, including direct critical advisories in Capacitor Android/iOS and Next.js; remediation is required before feature work. See `docs/migration/GATE_0C_BASELINE.md`.
