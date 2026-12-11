# Gate 3: unified game-library status

Date: 2026-12-11

## Outcome

The home game library now distinguishes three truthful states:

- **Play now** for the established Word Slide client;
- **Playable preview** for Investment Tinesty, Busted, Run Down, and Frustration;
- **Setup preview** for Transport Tinesty, whose approved foundation is inspectable but not yet a complete game.

The previous single “development/preview” status incorrectly placed the non-playable Transport setup under a “Playable previews” heading. Registry tests now enforce the distinction.

The shared local-game repository also exposes profile-scoped save metadata without game state. The library performs one metadata query for the active local profile (or guest) and shows a **Resume** badge on cards with an active shared session. Native queries select only metadata columns from SQLite and browser development strips state before returning summaries.

Corrupt metadata still fails read-only and does not reset storage. A library read failure simply omits badges and records a diagnostic; it does not block offline play.

## Verification

- Save-summary tests enforce profile isolation, newest-first ordering, and absence of state.
- Registry tests enforce playable/foundation classification.
- 174 TypeScript tests pass.
- Repository lint and the 19-route production web build pass.
- No dependency, gameplay rule, device, API, AWS, deployment, resource, or cost changed.

