# Implementation status
Date: 2026-12-10
Gate 0 read-only audit, Gate 0A source-document recovery, Gate 0B provenance import, and Gate 0C executable-baseline verification are complete. Exactly 240 source files are present and hash-verified. Go tests, all 52 TypeScript tests, lint, and the production build pass.
- Tinesty repository: planning history plus the committed Gate 0A authority-recovery checkpoint on branch `codex/migrate-word-slide-baseline`.
- Word Slide source: local recovery working tree has no commits or remote refs; the original directory remains untouched. Its approved 240-file snapshot is now imported with exact hashes and destination evidence in `docs/migration`.
- Recovered documentation: current Word Slide architecture/rulebooks/exports, original 14-file Transport archive, and later reviewed Transport overlay are preserved under `docs/source` with a checksum manifest.
- Decision authority: `DECISION_REGISTRY.md` now records precedence, available decision families, controlling cross-source resolutions, and traceability limits. The historical 595 tally remains unverified.
- Word Slide: substantial playable implementation found; current behavior remains unverified by this migration gate.
- Investment Dynasty and Busted: substantial playable local implementations and tests found; current behavior remains unverified by this migration gate.
- Transport Tinesty: deterministic Go/WebAssembly architecture proof found, not gameplay; the later no-WASM architecture supersedes it as the target.
- Run Down and Frustration: design complete, implementation unverified.
- AWS: recovered scaffold conflicts with INF-001–029 and must not be applied; no resource, account or cost changes occurred.
- Dependency security: npm audit reports 4 critical, 5 high, and 8 moderate findings. Direct non-major fixes are available for Capacitor Android/iOS and Next.js. No automatic fix or upgrade has been applied.
- All decisions: approved/superseded as documented; implementation status unverified until audit.
Maintain per-decision states Approved / In progress / Implemented / Verified / Blocked / Deferred / Superseded, with file/test references and date. Do not infer implementation from planning.

Next gate: Gate 1 shared-client foundation, beginning with an explicit toolchain and dependency-security remediation proposal. Repeat tests, lint, production build, Capacitor sync, and native builds after approved upgrades. No mobile installation, AWS call, or deployment occurred in Gate 0.
