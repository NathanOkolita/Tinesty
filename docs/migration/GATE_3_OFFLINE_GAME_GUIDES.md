# Gate 3 offline game guides

Date: 2026-12-11

## Outcome

Tinesty now has a bundled, searchable Rules and game guides screen. It is
reachable directly from the game library and requires no server connection.

The first verified guide set covers:

- Word Slide, including Standard, Lightning, and Waterfall play;
- Investment Tinesty; and
- Busted.

Search is case-insensitive, accepts multiple terms, and searches game names,
section headings, and rule text. Matching guides expand their sections so the
matched text is visible without opening each section manually.

Transport Tinesty, Run Down, and Frustration are explicitly identified as
pending. Their rules were not copied into the player-facing app before their
local gameplay integrations, avoiding a misleading claim that unfinished game
rules are currently playable or verified.

## Authority and boundaries

The guide text is a concise player reference derived from the current checked-
in game behavior, existing in-game rules, tests, and approved source rules. It
does not revise scoring, movement, game setup, economy, posting eligibility,
save formats, or availability.

The existing in-game instructions remain available. The shared guide is an
additional offline entry point, not a replacement for contextual instructions
or the authoritative development specifications.

No dependency, persistence key, schema, credential, API, native project, AWS
resource, or deployment changed.

## Verification

- 124 TypeScript tests pass, including guide inventory, blank search,
  case-insensitive content search, and multi-term filtering.
- Client lint passes.
- The 17-route production build passes and statically prerenders `/rules`.

## Follow-up

Add each remaining game's guide only with its locally integrated gameplay
checkpoint. A later acceptance pass should compare every player-facing guide
against its final versioned rules before release.

## Subsequent integration

Run Down and Frustration were added to the searchable guide inventory after
their deterministic local engines and playable routes passed their respective
Gate 3 checkpoints. Transport Tinesty remains deferred because its setup-only
foundation is not yet a playable match.
