# Implementation status
Date: 2026-12-10
Gate 0 read-only audit, Gate 0A source-document recovery, Gate 0B provenance import, and Gate 0C executable-baseline verification are complete. Gate 1 toolchain/dependency remediation is also complete and verified; the remainder of the shared-client foundation has not started. Exactly 240 source files are present and hash-verified. Go tests, all 52 TypeScript tests, lint, the production web build, Android debug build, and unsigned iOS simulator build pass.
- Tinesty repository: planning history plus the committed Gate 0A authority-recovery checkpoint on branch `codex/migrate-word-slide-baseline`.
- Word Slide source: local recovery working tree has no commits or remote refs; the original directory remains untouched. Its approved 240-file snapshot is now imported with exact hashes and destination evidence in `docs/migration`.
- Recovered documentation: current Word Slide architecture/rulebooks/exports, original 14-file Transport archive, and later reviewed Transport overlay are preserved under `docs/source` with a checksum manifest.
- Decision authority: `DECISION_REGISTRY.md` now records precedence, available decision families, controlling cross-source resolutions, and traceability limits. The historical 595 tally remains unverified.
- Word Slide: substantial playable implementation found; current behavior remains unverified by this migration gate.
- Investment Dynasty and Busted: substantial playable local implementations and tests found; current behavior remains unverified by this migration gate.
- Transport Tinesty: deterministic Go/WebAssembly architecture proof found, not gameplay; the later no-WASM architecture supersedes it as the target.
- Run Down and Frustration: design complete, implementation unverified.
- AWS: recovered scaffold conflicts with INF-001–029 and must not be applied; no resource, account or cost changes occurred.
- Local build tooling (APP-207 bounded scope): npm 11.12.1 is pinned in the devcontainer; stable persistent npm/Next/Go caches and lockfile-aware setup are verified. Warm production build time improved from 207 to 86 seconds and warm Go tests from 255 to 21 seconds on this workstation.
- Dependency security: Capacitor is aligned at 7.6.11 and Next.js/ESLint config at 16.5.1. Explicit compatible transitive updates reduce npm audit from 17 findings to 3 (0 critical, 1 high, 2 moderate). Remaining `glob`/nested `minimatch` and `tar` findings are Capacitor CLI development-tool transitives requiring incompatible parent/major changes; no automatic audit fix or forced override was used.
- All decisions: approved/superseded as documented; implementation status unverified until audit.
Maintain per-decision states Approved / In progress / Implemented / Verified / Blocked / Deferred / Superseded, with file/test references and date. Do not infer implementation from planning.

Next Gate 1 change: begin the approved shared-client foundation (native-only shell, local persistence/profile boundary, game registry/shared components) while preserving imported behavior and compatibility identifiers. No mobile installation, AWS call, or deployment occurred in this remediation.
