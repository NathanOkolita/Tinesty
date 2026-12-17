# Gate 3 setup defaults and Run Down artwork repair

Date: 2026-12-16

## Durable decisions

- Every fresh local game setup places the current saved local profile in human
  seat one. Other human seats retain distinct generated adjective-animal
  identities. Guest play remains transient and does not impersonate a saved
  profile.
- Fresh computer rosters are shuffled from the approved twelve Dickens
  opponents. Intermediate remains the default difficulty and no opponent may
  occupy two seats in one game. Saved games retain their exact opponent IDs;
  engine replays and simulations remain deterministic.
- The approved Run Down library composition remains the teal raised square,
  orange `10`, cyan `2`, and two motion sweeps. The repaired production asset
  includes the complete right edge and uses a centered, untransformed contain
  layout so no tile is clipped on portrait phone or tablet.

## Implementation boundary

- `randomizedAiSeatConfigurations` is a setup-only randomizer. Stable engine
  defaults and persisted AI identities are unchanged.
- `GeneratedPlayerAvatars` applies the active saved profile once when a setup
  screen opens or the active profile changes; deliberate later seat edits are
  not overwritten.
- Busted, Investment Tinesty, Run Down, Frustration, and Transport Tinesty use
  the shared behavior.

## Verification

- The complete 415-test TypeScript suite passes, followed by 20 focused roster,
  profile-seat, and library-artwork tests that include the final seat-default
  coverage. Lint and the production build pass.
- Guarded Capacitor sync, Android and signed iOS builds, data-preserving
  installs, and launches pass on the connected Pixel and iPad.

No gameplay rule, save schema, API, AWS resource, deployment, publication, or
real-money behavior changed.
