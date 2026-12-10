# Tinesty

Native Android and iOS tile gaming platform by Little Oak Mountain.

## Initial release library

- Word Slide
- Investment Dynasty
- Busted
- Transport Tinesty
- Run Down (formerly Ten-Two)
- Frustration

Dominoes is deferred. All six games must pass release acceptance before initial public release. No hosted browser gameplay; browser tooling is local development only. The AWS backend is API-only.

## Repository purpose

This repository begins as a planning and migration handoff, not a replacement for existing working application code. Import existing code only after a read-only audit and an approved migration plan. Preserve Git history and existing functionality where practical. No production deployments or AWS changes are authorized by this commit.

Planning baseline: 595 recorded approvals as reported in the planning conversation on 2026-12-10. This is a historical count, not evidence that every original record has been recovered or implemented. Original Transport Tinesty decisions and existing project source must be recovered and audited before their implementation. Missing historical details must not be invented.

## Development authority

Start with [`AGENTS.md`](AGENTS.md),
[`docs/DECISION_REGISTRY.md`](docs/DECISION_REGISTRY.md),
[`docs/MASTER_SPECIFICATION.md`](docs/MASTER_SPECIFICATION.md), and
[`docs/OPEN_QUESTIONS.md`](docs/OPEN_QUESTIONS.md). Recovered historical source
documents and their checksums are indexed in
[`docs/source/README.md`](docs/source/README.md); they do not supersede later
approved decisions.
