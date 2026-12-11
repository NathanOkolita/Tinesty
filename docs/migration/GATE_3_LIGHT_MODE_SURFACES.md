# Gate 3 light-mode surfaces

Date: 2026-12-11
Status: Verified locally

## Scope

The shared system-light theme now maps every translucent zinc surface variant
currently used by the client. It also maps the remaining zinc border variants.
Cards, overlays, panels, and navigation surfaces therefore use light surfaces
instead of retaining dark backgrounds when the device requests light mode.

## Preserved behavior

Dark mode, user-selected board/tile/button colors, high contrast, reduced
motion, game state, and persistence are unchanged. No new theme preference was
introduced; this completes the existing device-theme behavior.

## Verification

- 117 TypeScript tests pass.
- Web lint passes.
- The production web build passes with all 16 routes generated.

No dependency, schema, native project, device, authentication path, AWS
resource, publication, deployment, or cost changed.
