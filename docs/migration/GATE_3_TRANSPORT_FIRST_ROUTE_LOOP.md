# Gate 3 Transport first route loop

Date: 2026-12-12

## Outcome

Transport Tinesty now has a playable, profile-scoped local construction slice
on every versioned candidate map. This advances the rules contract to
`transport-local-3`; preview saves from older Transport versions are preserved
and fail closed under the existing current-game-data waiver.

- The active player may place road cells on highlighted legal land spaces.
- A player's first route must originate at that player's selected starting
  village. Later routes may originate at towns on that player's operational
  network.
- Routes extend orthogonally, automatically complete when they reach another
  town, retain permanent route identity, consume one generic tile per cell, and
  cannot branch through an ordinary cell.
- When one cell touches multiple unfinished routes, the player must explicitly
  choose which route to extend. Adjacency never silently merges route identity.
- Normal construction consumes the primary action. Placements one through
  three are free; placements four through six cost $500 each. The seventh
  placement is unavailable.
- Buying one generic tile for $500, selling one for $250, ending the turn, turn
  rotation, and allowance reset are available through the play screen.
- Construction commits versioned events. Strict replay validation independently
  reconstructs route-tile inventory, fictional cash, placement fees, current
  allowances, and latest route records; overlapping route cells fail closed.
- Candidate roads, towns, water, player ownership, and legal placement cells
  are visible on the portrait board. The dashboard uses shared collapsible
  details/rules/history panels and shared generated adjective-animal player
  identities with selectable avatars.
- The shared validated local-game repository now saves and resumes Transport
  village selection and construction per active local profile. Corrupt or old
  saves remain preserved and cannot be overwritten by the resume flow.

The matching Go rules version and construction constants are updated. The
existing independent Go route-topology tests remain green; authoritative online
construction commands are not introduced by this local slice.

## Verification evidence

- Focused Transport domain/construction/route tests: 23 passed.
- Complete web engine suite: 252 passed, zero failed.
- Complete web ESLint: passed.
- Next.js production static build: passed, 19 routes generated.
- Complete Go API suite: passed.
- `git diff --check`: passed before this checkpoint edit and required once more
  at final handoff.

All verification ran in the existing devcontainer/tool containers. No package
dependency, device build, installation, AWS request, deployment, publication,
resource, or cost occurred.

## Deliberate boundary

- All current Transport seats are local human/pass-around seats. Computer
  setup and route policy require a separate deterministic AI slice.
- Intentionally joining separate unfinished routes remains a distinct future
  atomic command. The current ambiguous-cell chooser extends one selected route
  and never silently merges identities.
- Bridges, shipping, railway construction, removal/reposition, draft undo,
  turn-start income/maintenance/resources, rewards, materials, development,
  facilities, cards, takeovers, scoring, endgame, and online play remain
  outside this slice.
- The 12 maps remain `candidate-*` content awaiting owner layout/name approval.
  This checkpoint does not change OPEN-15's final-content review boundary.

## Rollback

Revert the `transport-local-3` config/golden update, the construction module and
tests, Transport state/event/UI additions, and this documentation. No schema,
device, server, or cloud state needs reversal. Older preview saves were not
converted or deleted.
