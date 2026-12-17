# Gate 3 Transport construction-card completion

Date: 2026-12-12

## Outcome

Rules version `transport-local-28` completes the approved Rapid Construction
and Major Construction boundary for local play. Their independent six- or
nine-placement allowance now funds road, direct rail, shipping, declared river
bridges, and competitor crossings. An atomic structure must fit wholly inside
the chosen allowance.

Card placements do not consume the normal construction counter or primary
action and do not pay the ordinary fourth-through-sixth placement fee. Every
mode, terrain, bridge, crossing, cash, material, and physical route-tile cost
still applies. Turn submission is blocked until card-funded placements make at
least one route operational. Undo restores both the placement count and the
completion requirement.

The portrait client exposes explicit Normal/Card allowance controls. Computer
players simulate their deterministic construction policy before committing a
card and play it only when that exact policy can complete a route within the
allowance.

## Verification

- 358 TypeScript tests pass, including strict replay and deterministic computer
  construction-card completion.
- Repository lint passes.
- The 19-route production web build passes.
- No dependency, native/device, API, AWS, publication, deployment, resource,
  or cost changed.

## Next boundary

The remaining owner-approved OPEN-07 implementation is atomic direct
repositioning of unfinished infrastructure. Hostile card timing and online
authority remain separate unresolved boundaries.
