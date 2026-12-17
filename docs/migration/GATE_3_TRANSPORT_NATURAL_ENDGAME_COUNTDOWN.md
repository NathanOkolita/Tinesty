# Gate 3 Transport natural endgame and countdown

Date: 2026-12-12

Transport rules version `transport-local-17` implements the approved local
endgame trigger without changing any other Tinesty game.

- When the tile bank is empty and every town is connected, the current round
  is the final round.
- When the bank is empty but towns remain unconnected, the current player may
  start the ten-round countdown.
- Each other player may second the countdown once. Seconds shorten it by two
  rounds only at a round boundary, while preserving at least one complete
  remaining round.
- If all towns become connected during a countdown, the current round becomes
  the final round.
- A configured round cap still applies; whichever boundary arrives first wins.
- Route-tile resale is disabled after either endgame trigger.

The state records the trigger, initiator, initial and current final round, and
seconding players. Strict event replay derives and validates that state. The
portrait UI exposes only currently legal trigger/second actions and explains
the active deadline. Completion continues to use the v16 deterministic
standings and persisted results.

Verification evidence: the full TypeScript suite, lint, production build, Go
tests, Go vet, focused portrait Transport acceptance, and whitespace validation
must pass before this checkpoint is treated as complete.

Next gameplay boundaries are advanced Dynasty infrastructure tiers, then
removal/recovery and facility decommissioning where the reviewed rules are
sufficiently explicit.
