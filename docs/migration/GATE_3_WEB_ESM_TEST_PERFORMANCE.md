# Gate 3 web ESM test performance

Date: 2026-12-12

Status: implemented and locally verified

## Outcome

The `@tinesty/web` workspace now explicitly declares `"type": "module"`.
Its TypeScript source, tests, scripts, and configuration already use ES-module
syntax; the declaration makes that existing contract explicit.

Node previously inspected and reparsed every TypeScript test module after
detecting ES-module syntax. That emitted a warning for each test file and added
avoidable work to every verification run.

## Evidence

- The complete 261-test TypeScript suite passes without module-type warnings.
- Reported Node test duration fell from 9.755 seconds immediately before the
  declaration to 3.713 seconds immediately after it on the same warm
  devcontainer, a roughly 62% reduction for this run.
- Focused Transport tests, repository lint, the 19-route production build, and
  all 38 production-export portrait-phone/tablet Playwright scenarios pass.
- The 240-game deterministic cross-engine smoke gate completes with zero Run
  Down, Busted, or Investment failures; all 30 Frustration runs remain valid
  within the established bounded-campaign reporting contract. It now also
  completes 120 bounded, strictly replayed Transport candidate-map previews.
- No package version, lockfile dependency, gameplay rule, save format, native
  project, API, device, AWS resource, deployment, publication, or cost changed.

The timing is local evidence, not a guaranteed benchmark on every host.

## Rejected parallel-browser default

The same 38-scenario Playwright suite was benchmarked with two workers. It
finished only about one minute faster (roughly six instead of seven minutes)
and one profile-isolation scenario exceeded its 30-second timeout under the
additional contention. The unchanged one-worker configuration had already
passed 38 of 38. Keep the deterministic one-worker default unless the suite is
later partitioned or the contention is removed and remeasured.

## Rollback

Remove `"type": "module"` from `apps/web/package.json`. The prior behavior is
functionally equivalent but restores Node's warning and reparsing path.
