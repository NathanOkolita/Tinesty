# Gate 3 shared avatars and AI calibration

Status: implementation, native build, installation, and launch complete; visual
device review pending

Date: 2026-12-14

## Scope

- Replace platform-dependent emoji animals with a Tinesty-owned visual set.
- Give all twelve shared computer opponents stable portraits.
- Apply the same identity treatment to setup, private turn handoff, computer
  turns, score/result lists, and major player-detail surfaces.
- Preserve generated adjective-plus-animal names and immutable AI opponent IDs.
- Run a larger deterministic, multi-seed personality campaign before device
  testing.

## Implementation

- `apps/web/public/avatars/tinesty-player-animals-v1.png`: 6 by 4 player atlas.
- `apps/web/public/avatars/tinesty-ai-opponents-v1.png`: 4 by 3 opponent atlas.
- `apps/web/src/components/PlayerAvatar.tsx`: shared accessible sprite renderer.
- Human avatars use the animal encoded in the generated player name.
- Computer portraits use the persisted `AiOpponentId`, never a display name.
- Every rendered sprite supplies an accessible text alternative; portrait sizes
  range from 40 px in dense score strips to 96 px for handoff and AI-turn focus.

The artwork provenance and cell mapping are checked in beside the image files
at `apps/web/public/avatars/README.md`.

## Compatibility and rollback

- No save schema, game command, rules, or persistence key changed.
- Existing saves continue to resolve identities from generated player names and
  AI IDs.
- Rollback is limited to removing the shared renderer and restoring text-only
  identity surfaces; no data migration is required.
- No package dependency or infrastructure change was introduced.

## Verification

- 384 TypeScript unit and game-engine tests pass.
- ESLint passes.
- The production build passes with all 19 static routes.
- The five-seed campaign completed 60 games per engine and 15 samples per
  opponent without simulation or validation failure.
- Capacitor synchronization completed for Android and iOS.
- Android debug assembly completed; the data-preserving APK installation and
  launch completed on the connected Pixel.
- The signed iOS device build completed; installation and launch completed on
  the paired iPad.

The Android transfer required ADB's non-streaming mode over the wireless link.
The iOS build emitted only existing SQLCipher/Capacitor dependency warnings.
Human visual and screen-reader acceptance of the new artwork remains.
