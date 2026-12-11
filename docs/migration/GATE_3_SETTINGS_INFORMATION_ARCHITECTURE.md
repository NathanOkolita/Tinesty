# Gate 3 settings information architecture

Date: 2026-12-11
Status: Verified locally

## Scope

The Settings screen now groups its existing controls into focused collapsible
panels:

- Local players, open by default.
- Posting profile.
- Sound and music.
- Accessibility and appearance.
- Storage and recovery.

Server connection status remains directly visible between the local-player and
online-profile areas. The shared `CollapsiblePanel` component is reused so the
interaction and visual treatment stay consistent with the existing game
screens.

## Preserved behavior

This checkpoint changes presentation only. It does not change preference
values, defaults, validation, local-player selection, posting-profile behavior,
audio preview behavior, retention policy, reset confirmation, recovery-file
contents, persistence repositories, authentication contracts, or game rules.
No migration or data conversion is required.

## Verification

- 117 TypeScript tests pass.
- Web lint passes.
- The production web build passes with all 16 routes generated.
- `git diff --check` passes.

No dependency, schema, native project, device, AWS resource, publication,
deployment, or cost changed.
