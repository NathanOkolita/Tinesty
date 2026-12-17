# Gate 3 Frustration stalemate and Transport route foundation

Date: 2026-12-12

## Outcome

The four owner decisions accepted on 2026-12-12 are now recorded and their
first local implementation slices are complete.

### Frustration

- Rules version advanced to `frustration-local-4`; current-version test saves
  are intentionally not migrated under the existing owner waiver.
- A mandatory draw with an empty stock and only the protected discard settles
  the round as a stalemate.
- A compact deterministic fingerprint records committed draw positions; the
  third occurrence settles the round as a stalemate.
- Settlement scores every remaining hand, advances completed stages, awards no
  going-out credit or game win, rotates the next starter, and preserves all 108
  physical tiles.
- Saved-state validation includes strict position-history and round-end-reason
  validation. The UI explains the active stalemate rule.

### Transport Tinesty

- Rules version advanced to `transport-local-2` for the versioned map-schema
  and route-foundation boundary; current-version test saves are not migrated.
- The map schema now includes an explicit geography family and validated legal
  one- or two-cell bridge spans with land approaches.
- Twelve original `candidate-2026-12-12.1` maps exist: Inland Plains, River
  Valley, Mountain Pass, and Coast and Islands at sparse, moderate, and dense
  town counts. Terrain, town positions/names, port eligibility, and bridge spans
  are fixed; resources remain independently randomized per match.
- The setup screen selects and renders every candidate, labels it as awaiting
  final approval, generates shared adjective-animal player identities, and
  supports the complete unique starting-village selection flow. It stops at the
  route-construction boundary and does not claim complete gameplay.
- Independent TypeScript and Go route-domain modules encode town/DC endpoint
  legality, ordinary/junction connection limits, explicit ambiguous-placement
  choice, oldest-identity survival when unfinished paths merge, route lineage,
  origin-preserving severing, and half-value owned fragments.

## Verification evidence

- Focused Frustration tests: 27 passed.
- Focused Transport TypeScript tests: 23 passed before UI integration.
- Complete web engine suite: 247 passed, zero failed.
- Focused changed-file ESLint: passed.
- Next.js production static build: passed, 19 routes generated.
- Complete Go API suite: passed, including the independent Transport route
  package.
- `git diff --check`: required again at final handoff after this document edit.

All verification ran locally in the existing devcontainer/tool containers. No
device build, install, deployment, publication, AWS request, infrastructure
mutation, new dependency, or cost occurred.

## Review boundary and open work

- The 12 map names and layouts are candidates. Owner review is still required
  before changing their version from `candidate-*` or treating OPEN-15 launch
  content as final.
- Route records and topology operations are implemented, but board placement,
  route completion, bridge actions, inventory/cash commits, persistence events,
  and UI placement previews are the next integration slice.
- OPEN-02 and later economy questions remain blocked until their dependent
  features are reached. No economy, scoring, card, takeover, or online behavior
  was invented in this checkpoint.

## Rollback

The checkpoint is additive except for the Frustration local rules-version bump
and Transport map-schema extension. Rollback consists of reverting the changed
Frustration engine/UI/tests, Transport domain/UI files, new map/route modules,
and this decision documentation. There is no database, device, server, or cloud
state to reverse.
