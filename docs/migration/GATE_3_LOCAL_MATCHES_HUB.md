# Gate 3 local Matches hub

Date: 2026-12-11

## Outcome

The shared Matches screen now lists active local sessions for the current local profile or transient Guest. Investment Tinesty, Busted, Run Down, and Frustration saves appear in most-recent order and open their existing game route to resume. Completed, abandoned, unknown, and unroutable save records are not presented as active matches.

The list reads metadata only through the shared local-game repository; it does not load or expose game state. Profile changes display a loading state instead of briefly showing another profile's sessions. A read failure leaves every save untouched and shows the existing recovery-safe message.

Online match behavior remains unchanged. Signed-out online sections still make no request, and the development mock remains visibly identified. The game library remains available for starting new games.

The focused mapping test, focused lint, complete 187-test TypeScript suite, and 19-route production build pass. No gameplay rule, dependency, schema, save version, device, API, AWS resource, publication, deployment, or cost changed.
