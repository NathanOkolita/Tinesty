# Transport Tinesty implementation status

This file records implementation evidence against the approved roadmap. The
topical specifications remain the authority for gameplay rules. All currency
is fictional and non-redeemable.

## 2026-12-08 — P1.02a engine-boundary proof started

### Implemented

- Added a minimal deterministic Go engine under
  `apps/api/internal/games/transport/`.
- Added stable JSON request/response codecs, structured rejection results,
  persisted RNG state, optimistic revision checking, and idempotent command
  handling.
- Added native Go tests for deterministic replay, idempotency, conflicting
  command reuse, stale revisions, and malformed commands.
- Added a `js/wasm` command entry point and a reproducible build script.
- Added a typed TypeScript adapter that loads the same Go engine in the static
  Next.js/Capacitor client.
- Added a deliberately non-playable Transport Tinesty foundation screen so the
  boundary can be reviewed before gameplay rules are introduced.
- Added Transport Tinesty to the development game catalog.

The proof command (`poc.advance`) exists only to validate the architecture. It
is not an approved Transport gameplay action and must be removed or replaced as
P1.02b introduces the versioned domain model.

### Verification completed

- Full Go test suite passes, including the new Transport engine package.
- Web lint passes.
- Static web production build passes and exports the Transport route.
- WebAssembly build succeeds.
- Browser runtime verified: the engine loads as ready and a command advances
  revision and deterministic total from 0 to 1.
- Capacitor synchronization completes for Android and iOS.
- Android debug APK and signed arm64 iOS device app builds complete.
- Physical Android runtime verified by the product owner: Transport Tinesty
  opens and the deterministic transition button works.
- Physical iPad runtime verified by the product owner: the installed Transport
  Tinesty proof opens and works.

### Gate work still outstanding

- The product owner waived the repeat offline/network-disconnected device check
  on 2026-12-09. Android online runtime verification passed on 2026-12-08 and
  iPad runtime verification passed on 2026-12-09.
- Add native-Go/WebAssembly golden-fixture comparison automation.
- Benchmark at least 10,000 representative command calls.
- Record compressed/uncompressed artifact size, startup time, and available
  peak/steady memory measurements.
- Review the completed evidence before accepting the boundary and beginning
  P1.02b.

### Branding compatibility

Player-facing game names are now **Transport Tinesty** and **Investment
Tinesty**. Existing Investment Dynasty routes, storage keys, source filenames,
and domain identifiers are intentionally retained to preserve saved games and
avoid an unrelated migration.
