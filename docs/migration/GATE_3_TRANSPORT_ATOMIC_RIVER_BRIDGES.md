# Gate 3 Transport atomic river bridges

Date: 2026-12-12

Status: implemented and locally verified

## Outcome

Rules version `transport-local-5` implements the approved river-crossing subset
without entering unresolved recurring economy work.

- Fixed map bridge spans are the only eligible water crossings.
- Land approaches remain separate normal road placements.
- One- and two-water-cell bridges are explicit atomic actions: either the full
  declared span and every cost commit, or no state changes.
- Each water cell consumes one generic route tile, two construction placements,
  and $500 fictional cash.
- Pioneer omits materials. Merchant and Dynasty expose two stone and two iron
  per water cell and remain unavailable while the current playtest has no legal
  material-acquisition action.
- Strict replay verifies span identity, same-owner unfinished road attachment,
  terminal topology, clear far approach, exact cells, costs, allowances,
  inventory, cash, materials, and route conservation.
- The latest bridge remains a reversible construction draft and restores every
  tile, allowance, cash, and material cost on undo.
- The portrait board highlights affordable spans in cyan and uses an explicit
  confirmation with a complete cost summary.
- Candidate previews distinguish declared bridge water before play. The active
  panel explains an eligible but unaffordable crossing instead of making it
  silently disappear.

## Consistent platform behavior

- The offline Rules library describes only the implemented bridge boundary.
- Transport candidate setup, save, return-to-setup, Matches metadata, resume,
  and Back navigation have focused Playwright coverage in portrait phone and
  tablet viewports.
- Multi-human village selection and turns use the shared private
  pass-the-device handoff. Leaving uses the same save-aware confirmation as the
  other local games, and the compact history uses player-facing descriptions.
- Existing games, save namespaces, profiles, authentication boundaries, and
  infrastructure are unchanged.

## Deferred boundary

- Direct rail bridges, competitor-infrastructure crossings, shipping, route
  development/removal/repositioning, and advanced infrastructure remain
  deferred.
- OPEN-03 and OPEN-05 still block town milestones, resource production and
  recurring economy. No fallback material award or bank-purchase rule was
  invented.
- Candidate maps remain review content rather than approved launch maps.

## Candidate-map audit

The new physical-reachability audit walks land, fixed bridge links, and legal
port-to-port shipping connectivity. It found that the Coast & Islands family
had no mainland port in its sparse candidate, stranding the island component.
Candidate version `candidate-2026-12-12.2` adds one water harbor opening beside
Saltwick. All 12 candidates now make every town physically reachable. This is
an invariant correction to unapproved candidate content, not final map
approval.

## Verification

- Full TypeScript suite: 257 passed, 0 failed.
- Complete Go suite: passed.
- Full web lint: passed.
- Production web build: passed with all 19 static routes.
- Focused Playwright Transport lifecycle: passed in portrait phone and portrait
  tablet projects.
- No dependency, device, deployment, publication, AWS, or billable action ran.

## Rollback

Revert `bridges.ts`, the `bridge-built` event and replay branch, bridge UI and
tests together. Return TypeScript, Go, and the shared fixture from
`transport-local-5` to `transport-local-4`. Strict save versioning then rejects
local-5 previews rather than silently rewriting them.
