# Gate 3 shared AI turn presentation

Date: 2026-12-11

## Outcome

Run Down and Frustration now use one computer-turn presentation card. It shows the configured opponent name, difficulty, and personality without revealing the private hand. The existing shared AI presentation-speed preference still advances the turn automatically.

Players may select **Play now** to skip only the presentation delay. The button invokes the same deterministic engine command as the timer; it does not change the AI decision, game rules, random source, or persisted state shape. A shared turn-keyed gate lets the timer or any number of rapid taps claim a turn exactly once, and React effect cleanup cancels the superseded timer.

The games keep their distinct surrounding layouts: Run Down embeds the card beside the public pile, while Frustration retains a full privacy handoff surface.

## Evidence

- The complete 226-test TypeScript suite passes, including direct timer/tap claim and empty-key guard coverage.
- Repository lint passes.
- The 19-route production web build passes.
- Capacitor sync and both native builds pass. The final data-preserving Android install launches on the Pixel. The final signed data-preserving iPad install succeeds; automated launch could not establish the device tunnel, so visual iPad acceptance remains.
- No dependency, rule version, persistence contract, API, provider, infrastructure, deployment, resource, or cost changed.

## Remaining presentation work

- A post-turn review belongs only in games where public information can explain the decision without revealing hidden state.
- Browser interaction acceptance should verify timer/manual advancement mutual exclusion and resume/leave flows.
- Original approved opponent portraits remain separate artwork work.
