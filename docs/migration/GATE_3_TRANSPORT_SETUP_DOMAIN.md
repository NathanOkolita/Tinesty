# Gate 3: Transport Tinesty setup domain

Date: 2026-12-11

## Outcome

Transport Tinesty now has the first approved native TypeScript Phase 1 domain slice. It replaces the player-facing Go/WebAssembly counter proof with a portrait local-setup preview backed by real Transport configuration rules.

The domain centralizes and validates:

- 20 × 20 launch boards and two-to-four-player limits;
- Pioneer, Merchant, and Dynasty feature flags;
- connected-town and gross-wealth victory conditions;
- sparse/moderate/dense town counts, tile-bank supplies, and default round caps;
- every approved maximum-round choice;
- $10,000 starting cash represented as integer cents, five starting route tiles, material storage, and DC allowances;
- exact rational currency multiplication with half-cent ties rounded away from zero;
- versioned map metadata, terrain dimensions, unique separated towns, and density count;
- deterministic starting-village selection order, unique confirmed villages, and reversed first-round order.

The normal test command now includes game-module tests in addition to `src/lib` tests.

## Deliberate boundary

The setup screen cannot start a match because the 12 final map names/layouts remain OPEN-15 and route identity/topology remains OPEN-01. No generated fixture is presented as approved content. The UI states this directly while allowing the approved setup choices and derived values to be exercised.

The historical Go/WebAssembly proof remains in source for provenance but is no longer loaded by the route. The controlling architecture still calls for independent native TypeScript local and Go server engines with shared fixtures, not WebAssembly.

## Verification

- Five Transport domain tests cover configuration, presets, density, currency precision, map validation, and village/order setup.
- 171 total TypeScript tests pass.
- Repository lint and the 19-route production web build pass.
- No dependency, native-device, API, AWS, deployment, resource, or cost changed.

