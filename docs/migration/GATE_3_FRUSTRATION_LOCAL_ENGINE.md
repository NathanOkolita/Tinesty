# Gate 3 Frustration local engine

Date: 2026-12-11

## Scope

This checkpoint implements the approved deterministic Frustration rules that do not depend on the unresolved stalemate decision. It uses the shared local-game session boundary introduced with Run Down.

## Engine

`apps/web/src/lib/frustration.ts` now provides:

- 108 unique physical tiles, deterministic shuffle/deal, and conservation validation;
- all nine approved stage recipes;
- stage-1 natural ace/joker behavior and stage-2–9 wild behavior;
- permanent represented rank/color assignments, natural anchors, same-value sets, and same-color consecutive runs;
- simultaneous pre-draw stage validation from the starting hand;
- mandatory single draw, stock recycling, discard, and retained-last-tile turn completion;
- extra meld creation and endpoint-only table extension without rearrangement;
- individual and opposite-seat team qualification/scoring;
- cumulative hand scoring, stage advancement/reset, and the strict stage-9 win test;
- rotated next-round dealing; and
- strict serialized-state validation that rejects incompatible, duplicate, or non-conserving data read-only.

Automatic stalemate settlement is intentionally absent. The engine does not substitute a turn limit or other invented rule.

## Local portrait preview

The game library now opens `/games/frustration`. The pass-around preview supports two to four human seats, optional opposite-seat teams, privacy handoff, manual stage grouping, explicit wild assignments, stock/discard choice, new melds, table extensions, discard/last-tile endings, round results, next-round dealing, history, rules, and per-local-player save/resume in SQLite or the isolated browser mock.

The searchable Rules screen includes the locally implemented Frustration guide. When no registry item is planned, the empty Coming later section is omitted.

## Evidence

- 159 TypeScript tests pass, including 16 focused Frustration tests.
- ESLint passes.
- The optimized production build passes and generates 19 routes including `/games/frustration`.
- `git diff --check` passes.

## Deferred follow-up

- deterministic stalemate settlement requires the recorded owner decision;
- computer turns, three difficulty levels, and Dickens personality policy;
- complete team and individual final standings/Elo/statistics/achievements;
- online atomic command batching, idempotency, recovery, resignation, and AI replacement;
- interactive lessons, richer animation, and physical Android/iPad acceptance.

No dependency, old-data migration, AWS action, deployment, publication, device install, resource, or cost changed.
