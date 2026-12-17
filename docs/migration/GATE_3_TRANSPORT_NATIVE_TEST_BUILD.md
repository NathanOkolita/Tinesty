# Gate 3 Transport native test build

Date: 2026-12-13

## Scope

Prepare the approved `transport-local-30` local Transport Tinesty slice for
portrait device testing without changing gameplay rules, dependencies, API
behavior, or infrastructure.

## Build and test evidence

- Capacitor copied the current static export into both native projects.
- Android `assembleDebug` completed successfully and regenerated
  `apps/web/android/app/build/outputs/apk/debug/app-debug.apk`.
- An unsigned generic iOS device compile completed successfully.
- A development-signed iOS device build completed successfully for team
  `77WL5G453X` and bundle identifier `com.nathanokolita.wordshuffle`.
- The embedded iOS development profile is valid through 2026-12-20.
- Six focused production-export Playwright checks passed: Transport setup,
  save/resume, board fit/zoom, Merchant material/construction flow, and private
  irreversible card draw on portrait phone and portrait tablet projects.
- The Android APK installed and launched successfully on the connected Pixel
  10 Pro XL.
- The signed app installed successfully on the paired iPad Pro. Automated
  launch was denied because iPadOS requires the installed developer profile to
  be explicitly trusted. This is a device trust step, not a compile or install
  failure.

## Device acceptance boundary

After trusting the developer profile on the iPad, device testing should cover:

1. Open **Transport Tinesty** from the game library.
2. Confirm the setup screen remains usable without horizontal page scrolling.
3. Start the default candidate, select villages, and verify board fit, zoom,
   and pan gestures.
4. Exercise a Merchant material purchase and a road placement, then leave and
   resume from Matches.
5. Draw an action card and confirm the private card state remains readable.
6. When a lawyer-card defense opportunity occurs, confirm the target sees the
   pending action and can either use Legal Protection or decline it.

The ordinary acquisition and Hostile/Corporate Takeover transfer slice remains
the next implementation boundary; it is not represented as complete in this
device build.

## Change and cost statement

No dependency, API, AWS, hosted deployment, publication, or billable resource
changed. The native installations preserve the existing app data.
