# Gate 3 native back navigation

Date: 2026-12-11

## Outcome

Tinesty now handles Android's system Back action through the shared application
shell instead of allowing a nested screen to close the app or revisit the
splash screen.

The policy is deliberately small and deterministic:

- From a non-Home screen with application history, Back returns one screen.
- From a non-Home deep link without history, Back returns to Home.
- From Home, Android Back exits the app according to the platform convention.
- The shell's visible Back control uses the same history-or-Home behavior.

iOS has no Android-style hardware Back event. Its shared visible Back control
continues to provide the same one-screen navigation behavior.

## Dependency and security review

`@capacitor/app` is pinned exactly at `7.1.2`, the current Capacitor 7 release
of the official plugin. It has no package dependencies and peers with the
existing Capacitor 7 runtime.

The npm audit was captured immediately before and after installation. Both
results were unchanged: 0 critical, 1 high, and 2 moderate findings. The
remaining findings are pre-existing Capacitor CLI development-tool transitives
(`tar`, `glob`, and nested `minimatch`); this plugin introduced no new finding.
No automatic audit fix or incompatible override was used.

## Implementation boundary

- The native listener is registered only on Android.
- The pure navigation resolver is covered independently from Capacitor.
- No game route, save shape, persistence key, authentication behavior, API,
  native identifier, AWS resource, or deployment was changed.
- No application was installed on a physical device in this checkpoint.

## Verification

- 120 TypeScript tests pass, including Home exit, nested history, and deep-link
  fallback cases.
- Client lint passes.
- The 16-route production web build passes.
- Android and iOS Capacitor synchronization detects `@capacitor/app@7.1.2`.
- CocoaPods installs `CapacitorApp 7.1.2`.
- The Android debug build passes with the project's Java 21 toolchain.
- The unsigned iOS simulator build passes.

Physical Android Back behavior remains an acceptance item when a device is
available; it is not a prerequisite for preserving this locally verified
checkpoint.
