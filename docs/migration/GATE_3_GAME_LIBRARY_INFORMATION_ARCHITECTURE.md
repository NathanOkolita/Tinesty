# Gate 3 game-library information architecture

Date: 2026-12-11
Status: Verified locally

## Scope

The home game library now separates its existing registry entries into three
clear groups:

- Play now for released local games.
- Playable previews for testable games still in development.
- Coming later for planned games without routes.

Each card continues to use the registry's existing name, description, symbol,
availability, order, and route. The ongoing-matches link remains in place.

## Preserved behavior

This is a presentation-only change. It does not add or remove a game, expose a
planned route, change availability, rename an internal identifier, alter game
rules, or modify persistence.

## Verification

- 117 TypeScript tests pass.
- Web lint passes.
- The production web build passes with all 16 routes generated.

No dependency, schema, native project, device, authentication path, AWS
resource, publication, deployment, or cost changed.
