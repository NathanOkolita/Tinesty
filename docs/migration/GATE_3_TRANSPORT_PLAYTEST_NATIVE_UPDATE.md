# Gate 3 Transport playtest native update

Date: 2026-12-13

## Outcome

The current `transport-local-31` web export, including acquisitions, approved
map presentation, guided tutorials, and computer ordinary-acquisition policy,
is synchronized into both native projects.

## Android

- The synchronized debug APK compiled successfully.
- `adb install -r` installed it over the existing app without clearing data.
- The app launched successfully on the connected Pixel 10 Pro XL.
- A live process check confirmed `com.nathanokolita.wordshuffle` was running.

## iPad

- The synchronized iOS app compiled and signed successfully with development
  team `77WL5G453X` and the existing bundle identifier.
- Local deep signature verification passes.
- The app installed successfully over the existing app on the paired iPad Pro.
- Automated launch was denied by iPadOS because the development profile has
  not been explicitly trusted on the device. This is a device trust gate, not
  a compile, signature-generation, or installation failure.

On the iPad, open **Settings → General → VPN & Device Management**, select the
developer profile for `nathan.okolita@gmail.com`, and trust it. Tinesty can then
be opened normally.

## Change and cost statement

No gameplay rule, dependency, API, AWS resource, hosted deployment,
publication, or billable cost changed. Both installations used replacement
install modes intended to preserve existing application data.
