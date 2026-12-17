# Gate 3 Transport lawyer-card lifecycle

Date: 2026-12-13

Rules version `transport-local-30` implements the approved local defense window
and timed lawyer cards without changing any existing construction, economy,
trade, scoring, or endgame contract.

## Implemented

- Proactive Legal Protection uses the regular-card allowance and adds complete
  owner-turn cycles to any remaining duration.
- Production Restriction and Cease and Desist retire at initiation and remain
  pending until the target's next post-income defense opportunity.
- One eligible reactive Legal Protection card blocks every action in that
  pending batch without consuming the regular-card allowance.
- A player with pending actions cannot perform regular actions or submit the
  turn before resolving them.
- Production Restriction halves terrain production multiplicatively for its
  exact collection count, with half-up whole-unit rounding.
- Cease and Desist uses exact additive target-turn duration and blocks road,
  railway, shipping, bridge, crossing, reposition, Rapid Construction, and
  Major Construction commands. It does not disable unrelated turn actions.
- Legal Protection expires at the beginning of the protected player's later
  availability; skipped-turn semantics use the same deterministic boundary.
- Strict event replay reconstructs card retirement, pending batches, defense,
  active effects, duration changes, and production changes.
- Human play has a private defense screen and explicit lawyer-card controls.
  Computer players resolve defenses and may use the same validated lawyer-card
  commands without private-information advantages.

## Still outside this slice

Ordinary whole-route acquisitions, Hostile Takeover, Corporate Takeover,
facility acquisition, route/facility immunity, departure, and online deadline
or resignation orchestration remain separate work. The approved OPEN-09 rules
control those future implementations; they are no longer owner-decision
blockers.

## Verification

- 364 TypeScript tests pass, including proactive expiry, pending defense,
  reactive batch blocking, Cease and Desist scope, and strict replay.
- Full web lint passes.
- The 19-route production build passes.
- Complete Go tests pass with shared `transport-local-30` setup-version parity.
- The three-seed Transport simulator exits successfully.

No dependency, native device, API endpoint, AWS resource, deployment,
publication, or cost changed.
