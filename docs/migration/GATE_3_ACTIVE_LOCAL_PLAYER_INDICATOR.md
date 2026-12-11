# Gate 3 active local-player indicator

Date: 2026-12-11
Status: Verified locally

## Scope

The game library now shows the current local player before game selection. The
compact indicator links directly to Settings, identifies temporary Guest play,
and surfaces the existing recovery-required state without exposing saved data.

## Preserved behavior

The indicator reads the existing local-profile context only. It does not select
or create a profile, change persistence, alter statistics, modify a game setup,
or introduce a new identity concept.

## Verification

- 117 TypeScript tests pass.
- Web lint passes.
- The production web build passes with all 16 routes generated.

No dependency, schema, native project, device, authentication path, AWS
resource, publication, deployment, or cost changed.
