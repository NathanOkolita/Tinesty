# Gate 3 Transport balance audit and endgame-boundary fix

Date: 2026-12-13

## Outcome

Transport now has a repeatable, strict-replay balance-analysis tool covering the
approved map, preset, victory, difficulty, and player-count dimensions. The
first all-map smoke run exposed and reproduced a countdown-boundary defect that
the prior sparse-only matrix did not reach. The defect is fixed without changing
the approved endgame rule or local save format.

## Endgame correction

When countdown seconds would move the nominal final round behind the round that
just completed, the approved rule retains at least one complete remaining round.
The engine already calculated that later boundary correctly, but previously
tested completion against the stale earlier value before storing the corrected
value. A four-player moderate game could therefore be marked complete one round
too early and then fail strict replay.

Turn completion now calculates the boundary-adjusted endgame first and uses that
same value for completion. A deterministic regression reproduces the original
turn-88 failure and verifies successful completion.

## Balance tooling

`npm run analyze:transport-balance --workspace=@tinesty/web -- <seeds> <mode>`
supports:

- `smoke`: one rotating strict simulation on every approved map;
- `representative`: the map-wide smoke set plus the complete strategy matrix on
  one approved moderate reference map;
- `exhaustive`: every map × preset × victory × difficulty × player count.

The report groups game length, replay-event volume, ties, connected towns,
fictional gross wealth, route modes, facilities, card use, acquisitions, and
end reasons by all approved comparison dimensions. It identifies advanced
systems not observed in a sample. It measures current behavior only and does
not authorize economic changes.

## Evidence

- All-map smoke mode: 12/12 completed games after the fix, 566.4 seconds.
- The sample averaged 414.67 validated computer actions and 26.67 rounds.
- Rail, shipping, distribution centers, action cards, and acquisitions were all
  observed.
- Five games ended at the configured cap and seven by countdown; no natural end
  appeared in this small rotating sample.
- The rotating smoke sample deliberately favors breadth over statistical
  comparability. Its tie rates and per-dimension averages are not balance claims.
- Complete TypeScript suite: 381/381 passing.
- Web lint: passing.
- Production build: passing, 19 routes.

The representative and exhaustive modes are explicit long-running calibration
gates and are not part of routine lint, build, or the normal test suite.

## Change and cost statement

No gameplay decision, scoring value, economy value, rules version, save schema,
dependency, native project, API, AWS resource, deployment, publication, or
billable cost changed. Rollback is the source-level reversal of the endgame
ordering correction, regression, analyzer, and documentation; no data migration
is required.
