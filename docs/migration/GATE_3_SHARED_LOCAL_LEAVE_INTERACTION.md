# Gate 3 shared local leave interaction

Date: 2026-12-11

Status: Verified

## Outcome

Investment Tinesty, Busted, Run Down, and Frustration now use one local-game
leave control and one tested confirmation contract.

- A healthy saved session says that it can be resumed later.
- A failed save explicitly warns that the latest progress could not be saved.
- Run Down setup now receives the same confirmation protection as active play.
- Investment Tinesty now labels the active-game action **Leave game**, while its
  completed-result action remains **Create a new game** and does not show a
  misleading resume confirmation.

No save is deleted by leaving. Existing profile-scoped session repositories and
resume screens are unchanged.

## Verification

- 229 TypeScript tests pass, including the shared prompt contract.
- Web lint passes.
- The 19-route production build passes.

## Boundary

This does not add browser automation or native-device acceptance. Those remain
separate acceptance work against `LOCAL_GAME_ACCEPTANCE_MATRIX.md`.
