# Transport Tinesty architectural assessment and Phase 1 plan

**Status:** Reviewed; initial architecture decisions recorded in Decisions
242–244. No gameplay implementation has started. This assessment is based on
all 14 Transport Tinesty specification files and the repository as inspected
on 2026-12-08.

All money described by Transport Tinesty is fictional, non-redeemable game
currency. This plan introduces no real-money entry fee, wager, prize,
conversion, or withdrawal mechanism.

## 1. Executive recommendation

Add Transport Tinesty as an isolated game module inside the existing Tinesty
application. Preserve Word Slide, Investment Tinesty, Busted, the current
Capacitor shells, and all existing API routes.

The Transport rules engine should be written once in Go and exposed through
two adapters:

1. A WebAssembly adapter used by the static Next.js/Capacitor client for local
   offline play, previews, save validation, and later local AI.
2. A native Go adapter used by the existing Go API for authoritative online
   matches in Phase 3.

This is the only practical option identified that satisfies both the accepted
Go API ADR and Transport's requirement for one UI/network/storage-independent
engine. A second TypeScript rules implementation would create formula drift and
would directly conflict with the Transport architecture.

Before adopting this boundary, complete a short P1.02 proof of concept that
verifies standard Go WebAssembly in the browser, Android WebView, and iOS
WKWebView; measures bundle size, startup time, command latency, and memory; and
proves deterministic save/reload behavior. If those measurements are not
acceptable, stop and review the engine boundary rather than silently creating
two implementations.

Phase 1 remains local and offline. It should not add PostgreSQL tables, API
match endpoints, authentication requirements, push notifications, ratings,
career wealth, or online matchmaking.

## 2. Existing architecture observed

### Client and native shells

- `apps/web` is a Next.js 16 static export using React 19 and TypeScript. The
  same `out` bundle is packaged by Capacitor 7 for iOS and Android.
- The Tinesty home page uses a data-driven `GAME_CATALOG`; each implemented
  game has its own static route and React component.
- `AppState` supplies the shared shell, navigation, theme colors, API status,
  sound/music preferences, splash screen, and Word Slide statistics.
- Investment Tinesty and Busted have pure-looking TypeScript transition
  functions with `node:test` coverage, but they are independent engines rather
  than a shared match framework.
- Current local games serialize one active game as JSON in `localStorage`.
  Investment Tinesty includes a turn history; neither game has a generic,
  transactional snapshot-and-event store.
- Existing game randomness is injectable for tests, but defaults to
  `Math.random`; random stream state is not domain-separated or persisted.
- The native shells are currently locked to portrait globally in both iOS and
  Android.

### API and persistence

- `apps/api` is the accepted Go 1.24 `net/http` API with `pgxpool`, embedded SQL
  migrations, PostgreSQL, and stateless processes.
- Existing routes are primarily Word Slide posted-board validation,
  leaderboards, development identity, friends, and board sharing.
- The current schema has players, provider identities, friendships, posted
  boards/runs, board shares, and first-attempt records. It does not yet contain
  a generic match, participant, command, snapshot, turn, deadline, or
  notification model.
- Development authentication is implemented. Production Apple/Google token
  handling and secure mobile session storage are not yet implemented.
- OpenTelemetry/Prometheus HTTP metrics, PostgreSQL migrations, health checks,
  container builds, and Graviton-compatible API deployment are reusable for
  later online work.

### Development and testing

- Node work runs in the devcontainer workspace service. Go checks run in a
  separate `go-tools` service. The Node workspace image does not currently
  contain Go, so a WebAssembly build needs an explicit reproducible build step.
- Web game tests use the built-in Node test runner. API tests use Go's testing
  package. There is no browser end-to-end or visual regression suite.
- The repository already favors narrow game-specific modules and explicitly
  rejects premature universal-game abstractions.

## 3. Reusable components and services

### Reuse directly

- Tinesty home catalog, game route convention, shared top navigation, settings
  entry point, safe-area handling, light/dark theme, and Capacitor packaging.
- Responsive panel, dialog, collapsible-section, setup-screen, pass-around
  player naming, and privacy-screen interaction patterns from Investment
  Tinesty and Busted. Reuse the interaction language and styling, not their
  rules or state types.
- The shared player animal-name list may seed local profile choices if product
  design approves it; Transport colors and accessibility patterns remain
  Transport-owned data.
- Existing sound/music preference controls and reduced-motion/device-theme
  behavior, after separating reusable controls from Word Slide-specific audio
  playback.
- Go module, API process, migrations, PostgreSQL connection pool,
  observability middleware, container pipeline, health checks, and REST
  conventions for Phase 3.
- Existing internal player IDs, identity linkage, friend relationships, and
  aliases for future invitations and online participants.

### Reuse through a small shared interface

- Add a transactional IndexedDB helper for local game records. It should be a
  narrow storage primitive usable by future games, not a universal rules or
  state model.
- Add a local-profile repository for persistent local name/color preferences
  and guests. Existing per-game animal preferences can remain compatible and
  need not be migrated immediately.
- Retain the existing native portrait lock. Transport landscape support is
  deferred, so no game-level orientation plugin or policy is needed in Phase 1.

### Do not reuse as Transport foundations

- Do not extend the 1,600-line Investment Tinesty engine into Transport. Its
  coordinate helpers and immutable-update style are useful references, but its
  graph, economy, randomization, save model, and rules are game-specific.
- Do not put Transport state into `AppState`; that component already combines
  unrelated shell and Word Slide concerns.
- Do not use Word Slide `PostedBoard`/`PostedRun` tables for Transport matches.
  Those records represent immutable replay challenges, not multi-turn matches.
- Do not trust client-calculated Transport outcomes when online play is added.

## 4. Proposed package boundaries

Names are proposed and may be adjusted to existing Go conventions during
P1.02 without changing the boundary.

```text
apps/api/internal/games/transport/
  config/          validated rules, presets, economy and card definitions
  maps/            versioned map schemas, validators and authored map data
  domain/          IDs, values, state, commands and events
  rng/             saved, domain-separated deterministic streams
  engine/          command validation/application and turn state machine
  graph/           routes, bridges, towns, facilities and derived networks
  economy/         integer-cent calculations, ledgers and scoring
  persistence/     versioned snapshot/event codecs (no database dependency)
  view/            player-redacted and public projections

apps/api/cmd/transport-wasm/
  main.go          narrow JSON command/query bridge for local client

apps/web/src/games/transport/
  engineClient.ts  typed WebAssembly adapter and error mapping
  localStore.ts    Transport repository over shared IndexedDB transactions
  profiles.ts      Transport setup/profile adapter
  components/      setup, board, dashboard, privacy, history and results UI
  routes/          UI orchestration only; no rule formulas

apps/web/src/app/games/transport-tinesty/page.tsx
apps/web/public/transport/       generated/versioned WebAssembly runtime files
```

The domain engine must not import HTTP, PostgreSQL, React, browser globals,
Capacitor, or wall-clock APIs. Commands include the acting player, command ID,
expected state version, and explicit time where time is relevant. A successful
command returns the new state, committed domain events, and derived projection;
a rejected command returns a stable reason code and explanation without
partial mutation.

Configuration and maps are validated into immutable engine values. Currency
uses integer cents. Materials and tiles use whole integers. State stores actual
expenditure separately from standard asset value. Each random domain has a
persisted independent stream: map selection, resource layer, starting order,
card deck, and later AI.

## 5. Specification/platform conflicts

### C1 — One engine versus the current language split

The client currently executes TypeScript game rules while the authoritative
server is Go. Transport requires one engine across local, simulation, AI, and
online play. Implementing Transport like Investment Tinesty would violate that
requirement. The proposed Go/WebAssembly boundary resolves the conflict while
retaining the accepted Go API.

### C2 — Rules updates versus immutable match rules (resolved)

Decision 242 adopts Tinesty's immutable-match policy and supersedes Transport
Decision 196. Every match pins its rules, configuration and map versions;
balance updates apply only to new matches. Storage-schema migrations may make
old state readable but must not silently change its gameplay rules.

### C3 — Orientation (resolved)

Decision 244 retains the existing global portrait lock for Transport on iOS
and Android. This avoids changing Word Slide, Investment Tinesty, or Busted and
removes the need for a per-game orientation mechanism in Phase 1. Landscape is
deferred. Desktop/browser layouts may still respond to available width.

### C4 — Persistence quality

Existing local games use a single `localStorage` JSON value. Transport requires
multiple saves, snapshots plus full committed history, draft preservation,
atomic transactions, recovery to the last valid committed state, and no reroll
or rollback. Use IndexedDB transactions and a versioned repository; do not
weaken the Transport requirement to match existing storage.

### C5 — Profiles

The existing app has per-game animal-name preferences but no shared local
profile service. Transport requires persistent named/color profiles and guests.
A narrow local profile repository can be introduced without migrating or
rewriting existing games.

### C6 — Versioned generic matches do not exist yet

The Go API has social and posted-board capabilities but no shared match model.
That is not a Phase 1 blocker. Phase 1 snapshot/event formats should be designed
so the exact engine can later be hosted by the API, but no speculative online
database schema should be added now.

### C7 — Phase 1 resignation depends on Phase 2 AI

The approved local resignation behavior replaces a player with an AI, but AI
is Phase 2. Phase 1 needs an explicit rule: hide resignation until Phase 2, or
define a temporary passive/forfeit behavior. Hiding resignation is the lowest
risk recommendation.

## 6. Detailed Phase 1 implementation plan

Each milestone is independently reviewable. Do not start the next rules area
while its blocking OPEN decisions remain unresolved.

### P1.01 — Documentation and integration baseline (completed by this assessment)

- Preserve the supplied 14 files under `docs/transport-tinesty/`.
- Record repository integration points, conflicts, engine recommendation, open
  questions, and test gates.
- Obtain approval for the engine boundary and conflict resolutions.

**Gate:** product owner approves or revises this assessment. No gameplay code
before the gate.

### P1.02a — Engine-boundary proof of concept

- Create a minimal Go domain package with one deterministic state transition,
  stable JSON codec, typed error, and injected/persisted RNG state.
- Compile the same package natively for Go tests and to standard Go WebAssembly.
- Load it behind a TypeScript adapter in the static Next.js export.
- Verify browser, physical Android, and physical iPad operation while offline.
- Measure compressed/uncompressed artifact size, startup time, peak/steady
  memory where available, and at least 10,000 representative command calls.
- Prove identical native-Go and WebAssembly results for golden fixtures.

**Gate:** review evidence. If rejected, choose a new single-engine strategy
before continuing.

### P1.02b — Configuration, IDs, values, commands, events and invariants

- Encode all approved constants in versioned, validated configuration.
- Define stable IDs, board-size-independent coordinates, integer-cent money,
  whole resources, actual-cost ledgers, standard asset basis, player status,
  action allowances, commands, events, and structured rejection reasons.
- Implement independent seed streams with round-trip serialization.
- Add config validation, safe arithmetic, rounding helpers, event/state version
  checks, and invariant framework.
- Pin immutable rules/config/map versions for each match. Storage migrations
  must retain the pinned gameplay semantics.

**Tests:** invalid and boundary config, money scaling, rounding, serialization,
RNG reproducibility/isolation, no mutation on rejected command.

### P1.03 — Map schema and launch library

- Define versioned 20×20 map data and validation before authoring art.
- Author 12 original maps: four geography families by three fixed densities.
- Include stable town IDs/names, terrain, ports, bridge spans, density metadata,
  bank/default cap, and supported player counts.
- Generate only the resource layer per match using its independent stream.
- Build reachability, bridge, port, town-spacing, and tile-supply checks.
- Add a setup preview and random-from-library selector; expose no larger sizes.

**Content gate:** product owner reviews names/layouts. All 12 validators pass.

### P1.04 — Setup, local profiles and turn skeleton

- Implement 2–4 local humans, Pioneer/Merchant/Dynasty, either victory rule,
  map selection, cap, fictional economic scale, unique colors/patterns, and
  persistent local profiles/guests.
- Randomize village selection order, permanently confirm unique villages, then
  reverse the order for play.
- Initialize $10,000 scaled cash, five tiles outside bank supply, preset
  inventory, storage, DC/takeover allowances, and no starting income.
- Implement local pass-around privacy transitions, untimed turn availability,
  draft, confirmation, and committed event boundaries.

**Tests:** setup matrix, unique starts/colors, reverse order, preset feature
flags, conservation, and saved/reloaded turn skeleton.

### P1.05 — Route graph, placements and bridges

- Implement orthogonal topology, ordinary max-two-direction tiles, towns/DC
  junctions, automatic orientation, unfinished paths, completion, merging,
  parallel routes, circles, ports/shipping, rail/road modes, independent
  disconnected completed networks, and route identity.
- Implement normal placement allowance and paid fourth–sixth placements.
- Implement river and competitor crossings as atomic structures with distinct
  layers and inventories.
- Implement legal-placement and preview queries without suggested routes.

**Blocking decisions:** OPEN-01 and OPEN-07.  
**Tests:** topology table from TESTING.md plus randomized conservation and
atomic bridge failure cases.

### P1.06 — Town milestones, production and recurring economy

- Implement town growth/shrink, permanent reward ledger, destination-only
  bonuses, finite-bank tile rewards, operational route revenue, maintenance,
  terrain production, food conversion, material bank trading, storage, and
  overflow handling.
- Keep unfinished infrastructure free of revenue and maintenance.
- Implement preview and committed calculations through the same engine code.

**Blocking decisions:** OPEN-03 and OPEN-05.  
**Tests:** published economy examples, reward non-duplication, endpoint order,
all presets/scales, production edges, overflow/escrow, and negative cash.

### P1.07 — Development, protection, recovery and valuation

- Implement conversion, tier bottlenecks, protection, dismantling/reposition,
  temporary tile overflow, 50% actual recovery, and standard asset values.
- Track free/card investment separately from recoverable expenditure.
- Recompute derived routes, storage, town stages, and score deterministically.

**Blocking decisions:** OPEN-07 and OPEN-08. Pinned-version retention and
storage-schema migration design from partially resolved OPEN-14 must also be
covered by tests, but may not change a saved match's gameplay.

### P1.08 — Distribution centers and shared access

- Implement lifetime construction allowance, independent facility ownership,
  tiers, one-per-route, storage, branch creation, direct-only sharing, facility
  income, decommissioning notice/removal, support-cell protection, and
  acquisition persistence.
- Use explicit route/branch identities; do not infer revenue from all connected
  town pairs.

**Blocking decisions:** OPEN-01 and OPEN-02.  
**Tests:** ownership separation, no transitive access, no duplicate revenue,
storage, decommissioning, severed routes, and all facility tiers.

### P1.09 — Action cards and acquisitions

- Create the exact 45-card, 22-variant deck with an independent saved stream,
  private hands, public counts/history, next-own-turn eligibility, hand cap,
  retirement, and no rerolls.
- Implement ordinary and card takeovers, target locks, fixed prices, reactive
  defense, immunity, effect timing/stacking, and all construction/development
  cards.
- Ensure Pioneer exposes none of these controls or actions.

**Blocking decisions:** OPEN-07, OPEN-09, and OPEN-10.  
**Tests:** deck conservation and every card/acquisition acceptance case.

### P1.10 — Local trading and endgame

- Implement public local offers, escrow, modification/withdrawal on own turn,
  first valid acceptance, storage checks, cancellation at final scoring, and
  no tile/card/route trades.
- Implement natural ending, player-triggered countdown, seconding reductions,
  configured cap, equal turns, final pending resolution, DC acceleration,
  exact tie handling, and both scoring methods.

**Blocking decisions:** OPEN-05 and OPEN-06.  
**Tests:** transaction atomicity, asset conservation, all trigger orderings,
ties, and no extra final income.

### P1.11 — Crash-safe local persistence

- Add IndexedDB stores for metadata, committed events, snapshots, drafts, and
  local profiles. Use atomic transactions and checksums/version validation.
- Autosave every committed and draft change; support multiple games, explicit
  save/exit, resume, and deletion. Never expose restore to an older committed
  turn.
- On corruption, replay to the last valid committed event without rerolling;
  suspend and retain diagnostics if consistency cannot be restored.
- Decide Phase 1 resignation behavior before exposing it.

**Tests:** crash/failure injection at each transaction boundary, stale version,
bad snapshot, migration, RNG continuity, and no rollback of irreversible acts.

### P1.12 — Board, dashboard and complete local interaction

- Add Transport to the catalog only when a coherent playable vertical slice is
  available; route it independently from existing games.
- Build 20×20 zoom/pan/fit board, accessibility patterns, one overlay at a
  time, legal highlights, contextual actions, collapsible dashboard, draft
  previews, reasoned disabled controls, confirmation summary, privacy screen,
  public history, and results/board inspection.
- Do not place rule formulas in React. Do not leak private cards/materials
  between pass-around players.
- Retain the existing native portrait lock and verify that Transport does not
  change other games' orientation behavior.

**Blocking decision:** OPEN-13 for postgame private-data visibility.

### P1.13 — Help, tutorials, sound and accessibility

- Add searchable rules and contextual help generated from approved wording.
- Author three original, optional tutorial scenarios outside ranked/local stats.
- Add reduced motion, screen-reader labels, contrast/pattern support, and
  original or commercially licensed instrumental/effect assets.
- Keep audio preferences compatible with Tinesty settings, with game-specific
  sound manifests rather than adding Transport logic to Word Slide playback.

**Content gate:** tutorial scenarios and assets reviewed/licensed.

### P1.14 — Core release gate

- Run unit, deterministic scenario, integration, randomized invariant,
  persistence recovery, static export, browser, iOS, and Android checks.
- Demonstrate all three presets and both victories on all 12 maps with 2–4
  local humans.
- Record benchmark device/hardware and actual results; do not claim unmeasured
  targets.
- Confirm no regression to Word Slide, Investment Tinesty, Busted, shared
  navigation/settings, API, or native packaging.
- Confirm no real-money or redeemable currency path exists.

## 7. Gameplay decisions requiring product-owner input

### Resolved initial architecture decisions

1. **Active-match rules updates:** matches pin immutable rules, configuration
   and map versions; balance updates apply only to new matches (Decision 242).
2. **Currency rounding:** nearest cent with exact half-cent ties away from zero;
   resource halves remain whole-unit half-up and material recovery remains
   floor-per-structure (Decision 243).
3. **Native orientation:** Transport remains portrait-only on iOS and Android
   for the initial release; landscape support is deferred (Decision 244).

### Required before route construction (P1.05)

4. Define stable route identity after two unfinished paths merge, after a route
   is severed/rebuilt, and when a branch's transport mode changes.
5. Can an unfinished town-origin path terminate at an existing DC to establish
   shared access? If more than one automatic neighbor could complete/connect a
   placement, what deterministic connection priority or player choice applies?
6. Confirm whether a DC placed on a competitor route is itself connected
   immediately and which approach is required.
7. For river and competitor bridges, are approach land cells separate normal
   placements? Does a directly built railway bridge also pay the railway
   surcharge/materials in addition to bridge costs? How are costs handled when
   repositioning a water/bridge/advanced tile?
8. Do card-granted construction placements pay the normal fourth–sixth extra
   placement fees, or are those fees tied only to the ordinary allowance?

### Required before economy/facilities (P1.06–P1.08)

9. When both endpoints grow but only the destination can receive a milestone,
   is an unawarded origin milestone permanently forfeited or claimable after a
   later shrink/reconnect? Define deterministic ordering for simultaneous
   completion and tied merged endpoints.
10. Should resource assignment use independent weighted sampling per eligible
    cell, or a shuffled fixed quota matching exact map percentages? What does an
    edge/town neighbor contribute to a town's eight-neighbor production vector?
11. If reserved trade resources alone exceed reduced storage, are they retained
    in protected overflow until settlement/cancellation, or is another
    deterministic action taken? Approve a no-input balanced overflow fallback.
12. When a DC survives destruction of its original route, which endpoints and
    remaining branches define branch revenue and production?
13. Specify whether direct shared-route revenue and owned branch revenue can
    both be earned for the same underlying route, and where the 50% factor is
    applied. Define alternate resource-turn parity after ownership transfer.
14. Does virtual/shared access ever increase physical town connection stage?
    The current text implies no; confirm.

### Required before valuation/cards/endgame (P1.07–P1.10)

15. Is standard asset basis pinned to the match's configured prices, or
    recalculated from newer/current prices? Confirm treatment of material
    purchase premiums. The recommendation is match-pinned standard prices,
    while actual expenditure remains historical.
16. Define hostile-action expiry when a defensive turn is skipped or a player
    departs, and what happens to pending trades/attacks on local resignation.
17. Define exact turn/round duration semantics for Legal Protection and Cease
    and Desist, including stacking/extension, passive turns, and whether Cease
    and Desist blocks removal, DC construction/removal, card construction, and
    ordinary takeover.
18. Define the precise boundary for the ten-round countdown, mid-round
    shortening, pending attacks, final-turn detection, and the case where no
    active players remain.

### Required before full Phase 1 UI/content

19. **Local resignation:** hide it until Phase 2 AI (recommended), or approve a
    temporary passive/forfeit rule.
20. After a local game ends, are all players' formerly private cards and
    material inventories revealed, revealed only to their owner, or omitted
    from shared results?
21. Review and approve authored map names/layouts, tutorial scenarios, and
    first-time defaults. The specification approves the map matrix but not the
    actual content or first map/player-count default.

## 8. Explicitly deferred work

- AI opponents, simulation balancing, and AI biographies/assets (Phase 2).
- Online match tables, API commands, timers, redaction, concurrency, friends
  invitations, notifications, and server scheduling (Phase 3).
- Fictional career-wealth contributions, Elo, matchmaking, and competitive
  leaderboards (Phase 4).
- 30×30/40×40 maps, 6/8 players, map editor, continuous vehicles, and detailed
  cargo simulation.
- Any real-money purchase, wager, prize, redemption, or currency transfer.

## 9. Approval requested

Approval of this document authorizes only the proposed Phase 1 architecture
and sequence. The first implementation change after approval should be P1.02a,
the engine-boundary proof of concept, not gameplay.
