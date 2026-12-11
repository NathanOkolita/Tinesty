# Gate 3: Transport cross-engine configuration

Date: 2026-12-11

## Outcome

The approved Transport setup configuration and currency precision rules now have independent native TypeScript and Go implementations. This establishes the intended local/client and future server-authoritative boundary without WebAssembly.

A single checked-in JSON golden fixture is consumed by both implementations. It proves agreement on serialized match configuration, Merchant feature flags, moderate density values, and numeric round-cap encoding. Both languages validate the same rules version, player range, presets, victory conditions, densities, and round-cap choices.

Both engines also implement exact rational integer-cent multiplication with exact half-cent ties rounded away from zero, including negative values. Go uses arbitrary-precision intermediate arithmetic before checking the `int64` result; TypeScript uses `BigInt` intermediates before checking safe-integer output.

## Verification

- The Transport TypeScript golden parity and domain suite has six passing tests.
- The Transport Go package tests pass.
- The complete Go `go test ./...` suite passes.
- The normal TypeScript suite includes the game-module tests and totals 172 passing tests.
- No player-facing rule, dependency, native-device, API deployment, AWS resource, or cost changed.

