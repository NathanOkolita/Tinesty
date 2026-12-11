# Word Slide shared-session assessment

Date: 2026-12-11

## Finding

Word Slide does not currently have one durable session object to move into the shared local-game repository. Standard, Lightning, and Waterfall are three independent React state machines. Stop/resume currently keeps their state only while the component remains mounted; the durable storage inventory contains statistics and preferences, not a validated resumable Word Slide game snapshot.

This means the approved decision not to migrate current-version game data is naturally preserved: there is no legacy durable session that should be imported. The cutover should create only new versioned saves after the new contract ships.

## State that must remain authoritative

### Standard boards

- difficulty and timed/casual pace;
- current and initial board, selected position, move history, and replay eligibility;
- remaining time, elapsed time, milestones already awarded, completion and stopped state;
- first-attempt eligibility, posted-board identity, and reservation attempt identity;
- discovered-word bookkeeping needed to prevent duplicate scoring.

### Lightning

- pace, all ten predetermined words/stages, current stage, board and move history;
- remaining/elapsed time, score, completed words, stopped/finished state;
- challenge board identity, attempt reservation, and posting eligibility;
- the current definition may be reconstructed from the bundled dictionary and need not be duplicated in a save.

### Waterfall

- the complete predetermined 72-letter/drop schedule and current drop cursor;
- board, moves, unique found words, score inputs, and milestone count;
- remaining/elapsed time, next-drop offset, stopped/finished state;
- challenge board identity, attempt reservation, and posting eligibility.

Transient animation, popup, selected tile, publishing spinner, leaderboard response, audio, and interstitial state should not be durable authority.

## Safe cutover sequence

1. Define separate strict versioned state contracts and validators for Standard, Lightning, and Waterfall. Reject unknown fields, invalid grids, impossible counters, and inconsistent posting state.
2. Extract pure state transitions from each component far enough that serialization round trips can be tested without timers or React.
3. Persist new games under three stable shared-repository IDs while using the existing `word-slide` registry identity for presentation. Do not read or delete historical game keys.
4. On any resumed session, force `postingEligible` false before play can continue, regardless of the saved reservation. This preserves the approved first-attempt-only rule and makes stopped/app-restored behavior tamper resistant.
5. Store remaining duration plus a committed pause point, never a live wall-clock deadline. Time must not elapse while the app is stopped or backgrounded under the current local behavior.
6. Add each mode to the Matches hub only after its validator and resume flow pass browser tests. Keep statistics in their existing authoritative path until a separately reviewed statistics migration.
7. Cut over one mode at a time: Standard, Lightning, then Waterfall. Do not combine this with dictionary, scoring, board-generation, or posting-API changes.

## Required verification

- New/start/stop/close/relaunch/resume for timed and casual Standard games.
- All ten Lightning stages and a resume on an unfinished stage.
- Waterfall drop-cursor preservation before and after the final scheduled batch.
- Resuming always disables posting and cannot re-award milestones, words, completion bonuses, or local accomplishments.
- Corrupt saves remain untouched for recovery and do not fall back to a fresh post-eligible attempt.
- Shared Matches reads metadata only and never deserializes boards or definitions.

This assessment changes no code, storage, gameplay, device, API, or infrastructure. It narrows the next implementation into independently reviewable gameplay slices.
