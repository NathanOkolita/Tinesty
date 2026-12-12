# Gate 4 Word Slide browser acceptance

Date: 2026-12-12

## Outcome

Standard, Lightning, and Waterfall now join the shared-session real-browser
acceptance layer. Standard is exercised independently in Timed and Casual
pace. Each scenario runs against the production static export in portrait phone
and portrait tablet emulation.

Every scenario:

1. waits for the bundled dictionary and starts a new game;
2. verifies that the live game can be stopped;
3. waits for that mode's active shared save envelope;
4. verifies the mode-specific privacy-safe Matches entry;
5. follows the Matches resume link to the correct route;
6. restores the session in its required paused, permanently unpostable state;
7. explicitly resumes the clock; and
8. verifies that active play returns.

The Matches labels are **Word Slide**, **Word Slide — Lightning**, and **Word
Slide — Waterfall**. Their progress metadata remains limited to difficulty and
pace, stage, or unique-word count. The tests never read a board, move, target
word, letter schedule, score internals, or posting reservation.

Shared navigation coverage also opens Word Slide from the game library and
returns one screen without replaying the splash. Lightning and Waterfall each
return one screen to Standard rather than jumping directly to the library.

## Fairness boundary

Restoring and resuming are intentionally separate actions. App restoration
must not silently restart a timer, and the restored session is permanently
ineligible for posting before the player explicitly resumes the clock. The
browser scenarios preserve and assert this two-step interaction rather than
bypassing it for test convenience.

## Verification

- eight focused scenarios pass: Timed Standard, Casual Standard, Lightning,
  and Waterfall in two portrait viewports;
- the complete combined suite passes 34 scenarios with the four newer local
  games included;
- the tests use the same pinned Playwright tooling and production export as the
  four newer local games; and
- no gameplay rule, save version, dictionary, scoring, dependency, API, native
  project, AWS resource, deployment, publication, or cost changed.

Physical mode-by-mode interaction remains useful, but does not block continued
engine and client work.
