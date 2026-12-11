# Gate 3: unified local setup and Transport boundary

Date: 2026-12-11

## Outcome

Investment Tinesty, Busted, Run Down, and Frustration now use one accessible
offline seat selector for total players and human players. It consistently
clamps the human count when the total is reduced, identifies computer-filled
seats, and exposes pressed state to assistive technology. Each game retains its
approved player limits, names, teams, difficulty, mode, and other setup rules.

Transport Tinesty now has a strict serialized setup-state validator suitable
for the future shared local-session boundary. It validates the pinned rules and
map versions, player identities and order, inventory bounds, unique villages,
selection events, and selection/playing phase consistency. Corrupt state is
rejected rather than normalized or partially loaded.

This does not present a fixture as a final Transport map. Match start remains
disabled until OPEN-15 supplies approved maps and OPEN-01 resolves route
identity/topology. The next safe Transport work is the P1.04 turn/inventory
skeleton that does not depend on route topology, using strict state validation
and the existing shared local-session repository.

## Verification

- 177 TypeScript tests pass.
- Repository lint passes.
- The 19-route production web build passes.
- No dependency, gameplay rule, map content, save version, device, API, AWS,
  publication, deployment, resource, or cost changed.

