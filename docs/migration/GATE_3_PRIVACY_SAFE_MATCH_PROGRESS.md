# Gate 3 privacy-safe local match progress

Date: 2026-12-11

Status: Verified in automated web checks; native acceptance pending the next
device build.

## Outcome

The Matches hub now shows a short, engine-authored progress label for each
active local save:

- Investment Tinesty and Run Down: turn number;
- Busted: turn number and game length;
- Frustration: round and turn;
- Word Slide Standard: difficulty and pace;
- Word Slide Lightning: current stage;
- Word Slide Waterfall: unique-word count.

## Privacy and persistence boundary

The hub still does not load or deserialize game state. A new
`game_save_metadata` sidecar table stores only a bounded 80-character progress
label keyed to the save. Save state and metadata are written in one native
transaction. Browser-development records expose the same validated optional
field while omitting `state` from summaries.

The sidecar is created idempotently by the existing database initializer, so
no current save is invalidated. Saves without metadata remain readable and
gain a label on their next normal save.

## Verification

- 230 TypeScript tests pass.
- Web lint passes.
- The 19-route production build passes.

No game rule, saved engine state shape, dependency, online API, or deployment
changed.
