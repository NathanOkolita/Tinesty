# Gate 3 local-game browser acceptance

Date: 2026-12-12

Status: Automated acceptance passed; synchronized build installed and launched
on Android and iPad.

## Outcome

Tinesty now has a real-browser acceptance layer for the four shared-session
local games. The suite starts an offline game, verifies the pass-around privacy
surface where applicable, waits for the active save envelope, accepts the
shared leave confirmation, verifies the privacy-safe progress entry in the
shared Matches hub, and resumes the exact saved session for:

- Investment Tinesty;
- Busted;
- Run Down, including private reserve setup;
- Frustration.

Every flow runs against the production static export in both portrait phone and
portrait tablet emulation. The tests do not inspect private serialized game
state. They read only the browser-development save envelope's game identifier
and active status to avoid racing the asynchronous persistence effect.

A second scenario for every game explicitly selects one human seat and verifies
that play starts without an identity-confirmation dialog. This protects the
shared rule that pass-around privacy is required only when two or more people
share the device.

Run Down also has a deterministic regression for the computer-turn **Play
now** control. It forces the computer to start, clicks before the presentation
timer, and requires the visible turn history to advance. This reproduces the
previously reported unresponsive-button path without relying on a long random
game. The suite also follows every local game's library link and verifies that
shared Back navigation returns exactly one screen to the library without
reopening the splash.

Profile isolation is exercised through the player-facing UI: a Busted save is
created under one generated local player, a second generated player sees the
empty Matches state, and switching back restores the original player's match.
The test never reads the saved game payload. The current suite contains 22
passing browser scenarios across the two portrait viewports.

A disposable Busted browser save is also replaced with invalid state inside an
isolated test context. Loading the game must show the explicit recovery message
and leave the corrupted stored bytes unchanged. This confirms fail-closed,
read-only recovery behavior through the actual UI. Subsequent shared Back
coverage also includes Word Slide and its Lightning/Waterfall submode history;
the local-game file now contains 26 passing browser scenarios.

## Reproducible tooling

`@playwright/test` is pinned exactly to `1.66.0`. The devcontainer image now
contains Chromium's Debian runtime libraries, and a named volume retains the
downloaded Playwright browser between container recreations. Browser downloads,
reports, traces, and screenshots remain untracked build/test artifacts.

Run the suite inside the devcontainer:

```sh
npm run test:e2e --workspace @tinesty/web
```

The web server builds and serves the same static `out` artifact bundled by
Capacitor. The test URLs deliberately target the exported `.html` files because
Python's standard static server otherwise prefers Next's adjacent RSC support
directories; this does not change application routing.

## Dependency review

The post-install npm audit reports the same three toolchain findings: two
moderate glob/minimatch findings and one high `tar` finding under
`@capacitor/cli`. Playwright introduces none of them and has no reported direct
advisory. The existing Capacitor CLI finding remains the previously documented
incompatible-toolchain exception; it is not shipped in the runtime bundle.

After the full 24-scenario suite passed, the same static artifact was
synchronized into Capacitor. Android and signed iPad builds completed, were
installed over the existing apps with local data preserved, and launched on
both connected devices. No gameplay rule, random stream, save version,
dependency, API, AWS resource, deployment, publication, or cost changed.
