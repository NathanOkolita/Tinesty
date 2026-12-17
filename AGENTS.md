# Codex instructions — Tinesty

`/Users/nokolita/development/tinesty` is the sole authoritative source and
build repository. Its devcontainer workspace is `/workspaces/tinesty`. The
historical `/Users/nokolita/development/word-shuffle` directory is retained
only for provenance and must never be used to build, sync, install, or deploy.
Run `node scripts/assert-mobile-build-origin.mjs` before native synchronization.

Read docs/MASTER_SPECIFICATION.md, docs/DECISION_REGISTRY.md, docs/IMPLEMENTATION_ROADMAP.md, docs/OPEN_QUESTIONS.md, docs/design/NAVIGATION.md and the relevant game and architecture files before implementation. Later explicit user approvals supersede older decisions; never infer missing rules from commercial games or illustrative UI. Preserve existing working behavior unless explicitly revised. The historical planning tally is 595, not a verified count of recovered records.

First task: read-only audit of existing local project, Git history, remotes, dependencies, tests, rulebooks and original Transport Tinesty 244-decision specification. Recover original documents from existing project. Propose a non-destructive migration into this repo, preserving history where practical. Stop for approval before migration. Do not overwrite, delete, force-push or discard uncommitted work. Never commit secrets.

Controlled autonomy (APP-207): routine code organization, reusable components, bounded refactoring, algorithms, non-destructive schema migrations, indexes, tests, optimization and minor UI details are allowed within approved scope. Explicit approval required for material gameplay, scoring, economy, privacy/security or architecture changes; material dependencies; new AWS services/costs; destructive changes; production deployment; and advancing implementation gates. Report unresolved material conflicts; document minor assumptions.

All builds, tests and simulations local. No CI/CD runners, automatic deployments, hosted gameplay website or unapproved AWS resources. All six games must pass release acceptance before initial release. No real-money wagers, prizes, redeemable game currency or purchasable career wealth. Age-appropriate privacy and advertising; verify store requirements before release.

At each session update implementation status, decision traceability, session handoff, open issues, test evidence, files changed, resource/cost changes, rollback and next gate. Never mark work verified without evidence. GitHub specification commits are not authorization to deploy or modify AWS.
