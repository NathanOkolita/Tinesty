# Gate 3 Transport facility branches and tiers

Date: 2026-12-12

## Outcome

Transport rules version `transport-local-14` makes distribution centers true
land-route junctions and adds the approved Dynasty terminal and commercial-hub
upgrade path. The work extends, rather than replaces, the independently owned
basic-center contract from `transport-local-13`.

## Branching

- A center owner may start a new road or railway from an open orthogonal side
  of that center and complete it at a town.
- Every branch has a new stable route identity, names its supporting route as
  its parent, and retains its own owner, mode, physical path, maintenance, and
  town reward.
- DC-to-DC routes, shipping branches, ordinary-cell branches, mixed-mode
  ordinary junctions, and more than four physical DC directions remain illegal.
- Branch revenue uses the approved destination value plus the average value of
  the supporting route's original endpoint towns. Branch production uses all
  three town terrain vectors. The supporting route remains independently paid.
- The facility multiplier applies once to each completed qualifying supporting
  or branch route. Direct shared-route revenue remains tied only to the
  supporting route, preventing transitive or duplicate 50-percent payments.

## Dynasty facility tiers

- Basic to terminal costs $4,000 fictional cash, eight each of wood, stone, and
  iron, and three development moves. A terminal supplies 48 storage and a 2×
  facility-income multiplier.
- Terminal to commercial hub costs $6,000 fictional cash, twelve each of wood,
  stone, and iron, and six development moves. A hub supplies 72 storage and a
  3× facility-income multiplier.
- Upgrades are available only in the Dynasty preset, preserve facility identity
  and ownership, and are replayed with exact costs, tier transitions, and the
  existing six-move turn allowance.

## Presentation

Road and Rail modes automatically highlight legal open cells beside an owned
center. The board marks basic centers as `DC`, terminals as `T`, and hubs as
`H`. Game details show facility tier and expose a confirmed upgrade review when
the active Dynasty owner is eligible.

## Verification

- Focused branch coverage proves stable child identity, DC-to-town completion,
  parent lineage, branch economy, facility multiplier, and strict replay.
- Focused tier coverage proves exact terminal cost, material/storage changes,
  development moves, doubled income, and strict replay.
- The Transport test suite, lint, production build, Go parity checks, and
  portrait acceptance are recorded in the current implementation status.

## Deferred boundaries

Supporting-route severing/removal, facility decommissioning, route and facility
takeovers, protection, action cards, trading, scoring/endgame, and deterministic
computer play remain later work.
