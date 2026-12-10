# Tinesty / Word Slide agent guidance

## Product context

- Read `docs/TINESTY.md` before proposing or implementing product, game,
  platform, identity, social, leaderboard, notification, or infrastructure
  changes.
- Treat `docs/TINESTY.md` as durable product direction. Checked-in code,
  accepted ADRs, and narrower architecture documents remain authoritative for
  the current implementation.
- Preserve existing implementations and architecture decisions unless a
  revision is explicitly proposed and approved.
- Do not perform broad branding or package renames, repository restructuring,
  infrastructure replacement, or speculative multi-game abstraction solely
  because those ideas appear in the product vision.

## Shared working tree

- Treat this repository as the source of truth for work from the Codex IDE
  extension, Codex CLI, and the Codex desktop app.
- Before editing, inspect `git status` and preserve unrelated or uncommitted
  changes made by another chat or by the user.
- Do not run two agents against the same files at the same time. Prefer a new
  branch or worktree for parallel tasks.
- Keep durable project decisions in checked-in documentation rather than only
  in a chat transcript.

## Development isolation

- Run dependency installation, application processes, database migrations, lint,
  and builds inside the devcontainer.
- When already inside `/workspaces/word-shuffle`, run the npm commands directly.
- From the host, use the VS Code devcontainer terminal or execute commands in
  the existing Compose workspace service. Do not install project dependencies
  globally or use the host PostgreSQL instance.
- Do not mount the host Docker socket, home directory, or credential folders
  into the workspace container.
- Never commit `.env`, `.env.local`, credentials, tokens, or OAuth secrets.

## Dependencies and verification

- Keep direct npm dependencies pinned to exact versions and commit
  `package-lock.json` with dependency changes.
- Use `npm ci` for reproducible installs. Check advisories with `npm audit`
  before accepting dependency changes.
- After code changes, run the narrowest relevant checks, then `npm run lint`
  and `npm run build` when practical. Report any check that cannot run or any
  pre-existing failure.

## Project layout

- `apps/web`: static Next.js/Capacitor Tinesty client and game UI.
- `apps/api`: modular Tinesty Go API with embedded PostgreSQL migrations.
- `.devcontainer`: isolated Node.js and PostgreSQL development environment.
- `docker-compose.yml`: production-style local container stack; do not confuse
  it with `.devcontainer/docker-compose.yml`.
