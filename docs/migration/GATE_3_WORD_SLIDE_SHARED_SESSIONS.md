# Gate 3: Word Slide shared local sessions

Date: 2026-12-11

Standard, Lightning, and Waterfall now use the shared profile-scoped local-game repository. Native Android and iOS builds persist through the existing SQLite `game_saves` table; browser development continues to use the isolated browser mock.

## Persistence boundary

Each mode has an independent strict, versioned state contract and save identity:

- `word-slide-standard:<profile>` using `standard-session-1`;
- `word-slide-lightning:<profile>` using `lightning-session-1`;
- `word-slide-waterfall:<profile>` using `waterfall-session-1`.

All three records retain `word-slide` as their registry game ID. The Matches hub uses the stable save prefix to present and open the correct Standard, Lightning, or Waterfall route without deserializing private gameplay state.

The validators reject unknown fields, incompatible versions, malformed boards, impossible counters, inconsistent completion status, broken challenge schedules, duplicate word bookkeeping, and posting eligibility without a reservation. A rejected record remains untouched for future recovery and cannot be silently overwritten from the affected screen.

## Resume and fairness behavior

- Only newly-created sessions use these contracts. No current-version or historical Word Slide game data is read, migrated, deleted, or normalized.
- App-restored sessions always return paused and permanently set `postingEligible` to false.
- Any saved first-attempt reservation is invalidated when the player explicitly restores the session, and the local attempt ID is cleared.
- Timers store elapsed and remaining duration rather than a live wall-clock deadline, so stopped or backgrounded time is not deducted.
- Standard retains its board, initial board, move history, milestone level, discovered-word bookkeeping, and statistics-recorded guard.
- Lightning retains all ten predetermined stages, current stage, board, moves, score, and completed-word breakdown. Transient stage-completion popups are not persisted; the preceding committed state remains recoverable until the stage transition completes.
- Waterfall retains the complete 72-letter schedule, board, move history, unique words, milestone level, and drop cursor, including empty drops after the 24 scheduled batches are exhausted.

Completed sessions remain available to the retention policy but are not offered as resumable Matches. Existing Word Slide statistics and posting APIs remain authoritative and were not migrated or redesigned in this slice.

## Verification

- The web suite includes validator, corruption, completion, and forced-unpostable-resume coverage for all three modes.
- Matches routing covers Standard, Lightning, and Waterfall save identities.
- Production-export browser acceptance starts, stops, lists, restores paused,
  and explicitly resumes all three modes in portrait phone and tablet
  emulation. See `GATE_4_WORD_SLIDE_BROWSER_ACCEPTANCE.md`.
- Repository lint and the production static build pass.
- Physical-device interaction acceptance remains governed by `LOCAL_GAME_ACCEPTANCE_MATRIX.md`.
