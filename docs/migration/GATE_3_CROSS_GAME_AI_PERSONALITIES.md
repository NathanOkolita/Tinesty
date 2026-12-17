# Gate 3 cross-game AI personalities

Date: 2026-12-14

## Outcome

The twelve approved computer opponents now use one shared, immutable behavioral
profile across Run Down, Frustration, Busted, Investment Tinesty, and Transport
Tinesty. Personality is implemented independently from difficulty and affects
only legal choices made through existing engine commands.

## Implementation

- Added six bounded, unique tendencies for every stable opponent ID: risk,
  pace, planning, conservation, opportunism, and deterministic preference.
- Added one validated explicit-seat configuration path used by simulations, so
  an audit can rotate exact opponent identities without forging saved state.
- Run Down now expresses personality through private reserve setup, special
  conservation, rank choice, and multi-tile opportunity.
- Frustration now expresses personality through draw source, table-action pace,
  meld retention, and discard priority.
- Busted now expresses personality through carry acceptance, bank thresholds,
  and low-dice risk while preserving the mandatory new roll after accepting a
  carry.
- Investment Tinesty now expresses personality through share selection,
  starting capitalization, merger share handling, color preference, and legal
  tile search order.
- Transport extends its existing personality-aware mode/endgame/acquisition
  policy into option depth and public trading terms.
- The evaluator now covers both difficulty and personality for all five local
  multiplayer engines. Personality evaluation uses fixed three-player cohorts,
  Intermediate difficulty, and complete seat rotation.

Word Slide is intentionally excluded because it is a solo game.

## Evidence

- focused engine tests: 115/115 after compatibility corrections;
- shared roster/evaluator tests: 8/8;
- complete TypeScript suite: 384/384;
- web lint: pass;
- 19-route production build/static export: pass;
- one-seed personality matrix: 12 completed games per engine, 60 total, three
  equal samples per opponent in every engine;
- every engine produced at least three distinct personality outcome
  fingerprints.

The one-seed evidence is a wiring and determinism check, not a launch balance
claim. Larger multi-seed calibration remains release work.

## Compatibility and operations

- No game rule, save shape, rules/save version, public API, or dependency
  changed.
- Existing stable opponent IDs and difficulty values are preserved.
- No native build/install was required for this engine-only checkpoint.
- No AWS call, deployment, remote resource, or cost was created.
- Rollback is limited to the shared behavior profile consumers and personality
  evaluator; persisted games require no migration.
