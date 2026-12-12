# Gate 3: Busted carry-over roll guard

## Outcome

Busted now requires a player who accepts the previous player's carried score
and remaining tiles to make a new roll before banking. The rule is enforced by
the deterministic engine for humans and computer opponents, not only by the
button state.

The current-generation save state records whether that roll is still required.
Strict validation rejects inconsistent carry-over state, and the rules version
advances to `high-roller-draft-3`. Under the approved current-game-data
retirement policy, older preview saves fail closed rather than being silently
rewritten under the changed rule.

## Verification

- Regression coverage proves inherited points cannot be banked immediately.
- The same coverage proves normal banking becomes available after a new roll
  and valid keep.
- All 227 TypeScript tests, lint, the 19-route production build, native sync,
  Android debug build/install/launch, and signed iOS build/install pass. The
  iPad was locked when automatic launch was attempted.

No dependency, API, AWS, publication, deployment, resource, or cost changed.
