# Tinesty product, application and game-design export

**Publisher:** Little Oak Mountain LLC  
**Export date:** 2026-12-08  
**Purpose:** Self-contained context package for review in another ChatGPT or
Codex conversation.  
**Repository implementation status:** Active development; not a release
representation or legal opinion.

## How to use this export

This overview explains the current product and implementation status. The ZIP
also contains the complete authoritative source documents. When details differ:

1. A game's narrower rules document controls that game.
2. Later numbered approved decisions supersede earlier historical decisions.
3. Checked-in code describes currently implemented behavior, but an identified
   discrepancy should be reviewed before treating it as a product decision.
4. `DECISION_HISTORY.md` is historical context, not an independent ruleset.

Do not infer that a planned capability is implemented. Do not begin broad
renames, architecture replacements, or cross-game abstractions merely because
they appear in the product vision.

## Tinesty product vision

Tinesty is one consumer application containing multiple original
tabletop-style games. It is published by Little Oak Mountain LLC. The product
emphasizes friends, competition, private challenges, ongoing asynchronous
matches, multiple simultaneous games, game-specific leaderboards, friends-only
leaderboards, global rankings, and cross-game achievements.

The working Tinesty brand has not yet been trademark-cleared. The approved
visual mark is a purple diamond-shaped tile with a prominent white `T` on a
white background. Original code, artwork, audio, names, rules expression and
branding are required. References to commercial games describe influences
only and do not authorize copying their names, artwork, wording, trade dress or
code.

## Current application design

### Client and native applications

- One static Next.js/React client is exported and packaged for browser, iOS and
  Android through Capacitor.
- The home page is a game library. A shared top bar supplies the Tinesty home
  mark, one-screen back navigation, leaderboard/accomplishments access and
  settings.
- iOS and Android currently run in portrait orientation. Transport Tinesty has
  also been approved as portrait-only for its initial release.
- The application respects device light/dark mode and permits board, tile and
  button color customization with reset-to-default controls.
- Sound effects and music have independent enable and volume controls. Music
  runs only during active gameplay, pauses when the app is backgrounded and can
  use piano or genre-style arrangements.
- API connectivity is informational and shown through the settings indicator;
  local play remains available while disconnected.
- Game state and rules remain game-specific. The platform does not force every
  game into one universal state representation.

### Backend and persistence

- The hosted API is Go 1.24 using `net/http` and `pgxpool`.
- PostgreSQL is the system of record. API processes are stateless and embed
  their SQL migrations.
- REST APIs and push notifications are preferred for asynchronous games;
  persistent WebSockets are deferred until a demonstrated need exists.
- Server-authoritative validation is required for online moves and results.
- Commands that may be retried must be idempotent. Matches retain a materialized
  state plus an auditable event/turn history.
- Every released match pins immutable rules/configuration/map versions.
- Apple and Google are planned identity providers. Tinesty will not accept
  passwords and intends to retain only internal player IDs and keyed provider
  subject digests rather than names, emails or profile photos.
- Friend codes are random and non-PII. Friendship requires acceptance.
- Word Slide replay payloads are planned for Amazon S3 with PostgreSQL retaining
  authoritative metadata and validation state.
- The accepted published infrastructure direction is Amazon EKS on Graviton,
  subject to validation. K3s remains an unapproved alternative requiring an
  ADR before adoption.

### Shared platform direction

- Player accounts and explicit multi-provider/device identity linking.
- Friend invitations, accepted friendships and private matches.
- Multiple active matches and push notifications when it is a player's turn.
- Persistent state, complete turn history and versioned rules.
- Game, friends-only and global leaderboards plus cross-game achievements.
- Modular backend boundaries rather than premature microservices.
- Existing game behavior and compatibility identifiers remain unchanged unless
  an explicit migration is approved.

## Game portfolio and current status

### Word Slide — implemented flagship

Word Slide is a sliding-letter puzzle played on a portrait 7-column by 11-row
board. A letter can slide to an empty space only through a clear orthogonal path
of empty spaces. Valid words are complete horizontal or vertical contiguous
letter runs bounded by empty cells or board edges. Dictionary substrings inside
longer letter groups do not score.

#### Standard challenge levels

| Level | Letters | Vowels | Empty spaces |
|---|---:|---:|---:|
| Easy | 30 | 12 | 47 |
| Medium | 40 | 14 | 37 |
| Hard | 50 | 15 | 27 |

Timed games begin with 120 seconds. Milestones are based on the number of words
currently present on the board at 10, 20, 30 and 40 words. Each milestone adds
20 seconds and can be awarded only once per game. Casual games do not count
down. A casual result may be posted only if completed within 10 minutes.

For each valid word of length `L`, its word value is `10 × L` for lengths two
through four and `10 × L²` for longer words. The standard board score is the
sum of those word values multiplied by the number of valid words. If every
letter tile belongs to at least one valid word, add 5,000 points and, in timed
play, 500 points for each whole second remaining.

The dictionary accepts common English words, uses the bundled curated word list
and Princeton WordNet definitions as supporting data, and excludes explicit
terms. Explicit words neither highlight nor score.

#### Lightning

- Uses the normal 11-row by 7-column board.
- Preselects ten words, one at each length from 2 through 11 letters, with each
  stage's initial arrangement fixed in advance for repeatability.
- The player forms one valid target-length word at a time. Completing a stage
  briefly pauses play before advancing.
- Each completed word receives normal word points plus a 1,000-point stage
  bonus.
- Completing all ten stages adds 10,000 points plus the standard 500 points per
  remaining whole second in timed play.
- During an unfinished stage, its definition may be displayed without exposing
  the target word. Results list completed words, awarded points and the missed
  target where applicable.

#### Waterfall

- Uses the normal 11-row by 7-column board and a 120-second base timer.
- Preselects 72 letters as 24 batches of three. Each batch also stores three
  distinct starting columns.
- The first batch appears immediately. Every 10 seconds the existing board
  shifts down one row and the next batch appears at the top. Once all 72 letters
  have appeared, subsequent shifts add no new letters; tiles leaving the bottom
  remain gone.
- A unique word scores only once for the entire game, even after its letters
  leave the board.
- Every ten unique words adds 20 seconds.
- Waterfall is timed only.

#### Posting, challenges and accomplishments

- Local games and accomplishments remain private unless a player elects to
  post a completed board.
- A posted result must be the player's first attempt at that initial board. A
  restart, stop/resume or other invalidating action makes it ineligible.
- Posted challenges store immutable initial conditions and move/drop/stage
  history so the API can validate rather than trust client totals.
- A player may discover, share and challenge friends to posted boards. Friends
  and public leaderboards use verified posted results.
- Accomplishments are partitioned by Easy, Medium, Hard, Lightning and
  Waterfall and include games, averages, best scores, words and longest words.
  First-attempt rules apply to trophies and competitive statistics.
- Daily, weekly and monthly leaderboard concepts include score and longest-word
  records.
- A post-game interstitial-ad integration currently exists only as a
  placeholder.

#### Legacy Kids implementation

A 5×5 autoplay Kids implementation remains in the source but is not exposed in
the current player-facing mode selector. The current product direction removed
Kids mode from the app to avoid child-directed advertising complications. It
must not be presented as an available mode unless that product decision is
explicitly revisited.

### Investment Tinesty — playable local development build

Investment Tinesty is an original economic tile-and-share strategy game. It
supports two to four total players. Offline play supports local pass-around
humans and computer players; asynchronous online play is planned.

Core concepts include:

- An 8×12 coordinate board and five globally unique coordinate tiles per hand.
- Adding an empty coordinate or removing an occupied coordinate.
- Orthogonal dynasty formation, growth, dissolution, splitting and mergers.
- Six persistent in-game dynasty slots, 25 shares per dynasty, shareholder
  bonuses, share sales and two-for-one exchanges during mergers.
- Optional purchase of three total shares after a turn.
- A $10,000 default bank and debt limited to 50% of starting capital.
- Player-controlled game ending when a dynasty reaches 40 tiles or all active
  dynasties are safe and no additional dynasty can be formed.
- Majority/minority settlement and final-bank winner calculation; a player in
  debt cannot win.

The complete versioned draft rules, including split legality, safe dynasties,
merger sequencing, persistent dynasty behavior, computer turns and final
scoring, are included as `games/INVESTMENT_DYNASTY.md`.

### Busted — playable local development build

Busted is an original press-your-luck number-tile game for two through eight
players. Offline play supports pass-around humans and computers; authoritative
online play is planned.

- Six blank tiles independently reveal uniformly random faces 1–6.
- Players keep valid scoring combinations, reroll remaining tiles, and decide
  when to bank.
- Fast, Normal and Extended targets are exactly 500, 1,000 and 1,500 points.
- A player must bank at least 60 points in one session to get on the board.
- An on-board player may accept the previous player's remaining tiles and
  carried session value after a successful bank.
- The player must reach the target exactly. Exceeding it busts the turn and
  awards no new points.
- Individual 1s score 10 and individual 5s score 5; sets and six-tile special
  combinations use the complete table in the attached rules.

The complete draft rules and open playtest balance decisions are included as
`games/BUSTED.md`.

### Transport Tinesty — fully specified, not implemented

Transport Tinesty is a competitive orthogonal tile strategy game for two to
four players on a 20×20 board. Players begin at neutral villages, construct
road/rail/shipping routes between towns, collect route profits and—in advanced
presets—terrain resources, facilities, trading, cards and acquisitions.

It has three fixed presets:

- **Pioneer:** cash, routes, bridges, towns, distribution centers and rail
  conversion; no resources, cards, protection or hostile takeovers.
- **Merchant:** adds terrain resources, materials, storage, trading,
  protection, hostile takeovers and action cards.
- **Dynasty:** adds advanced transportation and facility tiers.

Every preset permits either most unique connected towns or greatest gross
wealth as the victory condition. Launch scope is 12 authored 20×20 maps across
four geography families and three town densities. Local pass-and-play is Phase
1; AI is Phase 2, online is Phase 3 and competitive fictional progression is
Phase 4.

The design contains 244 approved decisions. Decisions 242–244 establish that:

- matches pin immutable rules/configuration/map versions;
- currency rounds to the nearest cent with exact half-cent ties away from zero;
- iOS and Android support portrait only for the initial release.

The full 14-file specification, architectural assessment, Phase 1 plan and open
decision register are included in the `transport-tinesty/` directory. Gameplay
implementation has not begun.

All Transport money is fictional and non-redeemable. No real-money entry fee,
wager, cash prize, purchase of career wealth or external currency transfer is
part of the design.

### Ten-Two — concept only

Ten-Two is intended as a shedding card game with face-up and face-down cards,
2s resetting the pile and 10s clearing it. No complete reviewed Tinesty rules
document exists yet, so additional mechanics must not be inferred from other
games.

### Dominoes — concept only

Traditional dominoes is planned for relaxed asynchronous play. Variant,
scoring, draw/boneyard, blocking and player-count rules have not yet been
approved.

## Unresolved platform decisions

- Trademark clearance and final adoption of Tinesty and game names.
- Final EKS-versus-K3s production deployment choice.
- Production Apple/Google authentication and token lifecycle.
- Push-notification providers and device-token lifecycle.
- Canonical shared online-match and turn schema.
- Global rankings, cross-game achievements and supported house-rule policy.
- Store advertising/subscription details beyond the current placeholder.

## Intellectual-property and currency safeguards

- Implement original code, artwork, audio, UI expression, rule wording and
  branding.
- Commercial inspirations are design references only.
- Complete trademark, copyright and relevant patent review before release.
- All in-game currency is fictional unless a future separately reviewed design
  explicitly says otherwise. Nothing in this export authorizes wagering,
  redemption, cash prizes or real-money chance mechanics.

## Included authoritative documents

### Platform

- `platform/TINESTY.md` — durable product context.
- `platform/client-architecture.md` — static client, mobile and API boundary.
- `platform/0001-go-api.md` — accepted Go API ADR.
- `platform/Tinesty-Logo-Trademark.png` — current logo reference.

### Existing game rulebooks

- `games/INVESTMENT_DYNASTY.md`
- `games/BUSTED.md`

### Transport Tinesty

- `transport-tinesty/README.md`
- `transport-tinesty/GAME_RULES.md`
- `transport-tinesty/ECONOMY.md`
- `transport-tinesty/INFRASTRUCTURE.md`
- `transport-tinesty/ACTION_CARDS.md`
- `transport-tinesty/MAPS.md`
- `transport-tinesty/MULTIPLAYER.md`
- `transport-tinesty/AI_OPPONENTS.md`
- `transport-tinesty/UI_UX.md`
- `transport-tinesty/ARCHITECTURE.md`
- `transport-tinesty/TESTING.md`
- `transport-tinesty/IMPLEMENTATION_ROADMAP.md`
- `transport-tinesty/DECISION_HISTORY.md`
- `transport-tinesty/AGENTS.md`
- `transport-tinesty/ARCHITECTURAL_ASSESSMENT.md`
