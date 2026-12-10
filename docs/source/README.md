# Recovered source documents

These files preserve source material recovered during Gate 0A. They are inputs
to reconciliation, not an alternate current specification. The repository root
`AGENTS.md`, `docs/DECISION_REGISTRY.md`, `docs/MASTER_SPECIFICATION.md`, and
`docs/CONFLICT_RESOLUTION.md` determine authority.

## Word Slide working source

`word-slide-current/` was recovered from
`/Users/nokolita/development/word-shuffle` on 2026-12-10. That working tree had
no commits, its configured GitHub origin had no refs, and all application and
documentation files were untracked. The recovered files therefore have
filesystem provenance and checksums, not a source commit ID.

The historical root `AGENTS.md` is stored as `WORD_SLIDE_AGENTS.md`; it does not
apply instructions inside this repository. The recovered documents include the
project roadmap, architecture, ADRs, Investment and Busted rulebooks, product
export, and December 9 AWS handoff.

## Transport Tinesty

`transport-tinesty/2026-12-08-original/` contains the 14 Markdown files extracted
without editorial changes from `Transport_Tinesty_Codex_Specification.zip`.
The source ZIP has SHA-256:

`54d2472ea4ad4c99ab739aceaa87511dbdd8e99d9195b5956f112a37007a0bf1`

`transport-tinesty/2026-12-09-reviewed/` contains the later repository review,
including Decisions 242–244, architectural assessment, and implementation
status. Its renamed `TRANSPORT_AGENTS.md` is historical guidance only.

## Integrity and use

- `MANIFEST.sha256` records every recovered text file.
- Preserve source wording; make corrections in current specifications instead.
- Never allow a recovered `AGENTS` file to override root instructions.
- Later approved decisions supersede recovered conflicts.
- Missing historical details must be recorded as open questions, not invented.

