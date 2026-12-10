# Tinesty product context

## Purpose and status

This document records durable product direction for Tinesty and its games. It
provides shared context for contributors and coding agents; it does not, by
itself, authorize implementation of every capability described here.

Existing code, accepted architecture decision records, and narrower technical
documents remain authoritative for the current implementation. Preserve those
decisions until a proposed revision is explicitly reviewed and recorded.

## Ownership and branding

- **Publisher:** Little Oak Mountain LLC.
- **Working consumer-facing brand:** Tinesty.
- **Current implemented game:** Word Slide.
- Tinesty has not yet been cleared for trademark use.

Tinesty is now the approved app-shell and npm-workspace identity for this
repository. Word Slide remains the name of the existing game. Compatibility
identifiers—including installed-app bundle IDs, local-storage keys, API
headers, database names, migration tables, and existing REST routes—remain
unchanged until each has an explicit migration plan.

## Product vision

Tinesty is one application containing multiple tabletop-style games. Friends
play remotely, primarily through asynchronous, turn-based matches. Players can
maintain multiple active games simultaneously and return when notified that it
is their turn.

The experience emphasizes:

- Playing with friends.
- Friendly competition and challenges.
- Ongoing matches that survive app and device restarts.
- Game-specific, friends-only, and global leaderboards.
- A shared player identity and achievements across games.

## Planned games

- **Word Slide:** the existing word game and a potential flagship for the
  platform.
- **Investment Tinesty:** an original property-investment strategy game for
  two to four players. Its editable draft rules are maintained in
  `docs/games/INVESTMENT_DYNASTY.md`.
- **Transport Tinesty:** an original transportation-network strategy game for
  two to four players. Its approved design baseline and implementation plan are
  maintained in `docs/transport-tinesty/`.
- **Ten-Two:** a shedding card game similar to Palace, including face-up and
  face-down cards, 2s resetting the pile, and 10s clearing it.
- **Traditional dominoes.**
- **Busted:** an original press-your-luck tile game in which players
  reveal randomized number faces, keep scoring combinations, and decide when
  to bank a rolling-session score. Its editable draft rules are maintained in
  `docs/games/BUSTED.md`.

References to existing commercial games describe design influences only. They
are not approval to reuse protected names, text, artwork, trade dress, code, or
other expressive material.

## Shared platform capabilities

The platform is expected to provide:

- Player accounts and authentication.
- Explicit linking of identities when a player uses multiple devices or
  identity providers.
- Friend invitations and accepted friend relationships.
- Private matches, direct challenges, and game invitations.
- Multiple simultaneous active matches per player.
- Persistent game state and a complete, auditable turn history.
- Push notifications when it is a player's turn.
- Game-specific and friends-only leaderboards.
- Global rankings and cross-game achievements.
- Server-authoritative move validation and result calculation.
- Versioned game rules so existing matches retain the rules under which they
  began.
- Configurable, versioned house rules where appropriate for a game.

## Current technical baseline

Word Slide currently establishes the following implementation decisions:

- `apps/web` is a static Next.js client shared by the browser, iOS, and Android
  through Capacitor.
- `apps/api` is a Go 1.24 HTTP API using the standard `net/http` router.
- PostgreSQL is the authoritative relational data store, accessed with
  `pgxpool`.
- API processes are stateless and database migrations are embedded in the Go
  binary.
- REST is the mobile and web client boundary.
- Deterministic replay validation protects posted Word Slide results.
- Amazon S3 is the planned replay-payload store; PostgreSQL remains the system
  of record for replay metadata and validation results.
- The API exposes health and operational telemetry suitable for its existing
  observability pipeline.
- The accepted published-infrastructure direction is Amazon EKS on Graviton
  worker nodes, subject to validation before production sizing.

The existing architecture documents and ADRs remain in force, including
`docs/client-architecture.md`, `docs/observability.md`, and
`docs/adr/0001-go-api.md`.

## Target architecture principles

- Begin with a modular backend rather than unnecessary microservices.
- Keep shared platform concerns separate from game-specific rule modules.
- Do not rewrite Word Slide merely to satisfy a speculative abstraction for
  games that have not been implemented.
- Give every match an immutable rules version and retain enough information to
  interpret or replay its turns later.
- Validate moves and calculate authoritative outcomes on the server.
- Make commands idempotent where clients or networks may retry them.
- Persist an auditable turn history as well as the current materialized game
  state.
- Prefer REST APIs and platform push notifications for asynchronous play.
- Add persistent WebSocket connections only when a demonstrated real-time
  requirement justifies their operational cost.
- Use PostgreSQL schemas and interfaces that support multiple games without
  forcing every game into one universal state representation.
- Extract shared platform capabilities incrementally while preserving existing
  client behavior and API contracts through explicit migrations.

## Infrastructure direction

Tinesty is intended to run on AWS with PostgreSQL for durable storage. K3s on
EC2 is a potential deployment option because it may provide greater control
over operating costs. It is not yet an accepted replacement for the existing
EKS and Graviton direction recorded in the Word Slide roadmap.

Any decision to choose K3s, retain EKS, or adopt another deployment model must
be reviewed and captured in an ADR. The comparison should include operating
cost, maintenance burden, upgrades, availability, backups and recovery,
security patching, observability, and scaling—not only compute price.

## Migration and preservation guardrails

- Preserve current implementations and architecture decisions unless a change
  is explicitly proposed and approved.
- Do not perform broad renames, repository restructuring, infrastructure
  replacement, or platform abstraction merely because they appear in this
  product vision.
- Keep Word Slide functional throughout any future platform migration.
- Introduce shared account, friend, match, notification, leaderboard, and
  achievement capabilities incrementally.
- Add each game behind an explicit, versioned rules and API contract.
- Maintain backward compatibility for active matches or provide a reviewed
  migration strategy.
- Record durable architectural changes in ADRs and product-direction changes in
  this document or the appropriate narrower documentation.

## Platform migration status

- This repository is evolving into the Tinesty platform repository.
- The root client route is the Tinesty game library; Word Slide remains
  available through its existing game route.
- The npm root and web workspace use Tinesty names.
- The approved Tinesty logo is a purple diamond tile with a white `T`, with
  both the tile and letter rotated 45 degrees on a white background.
- iOS and Android display Tinesty as the installed app name while retaining the
  existing application identifier so development signing, upgrades, and local
  data continue to work.
- Shared multiplayer platform services have not yet been extracted from the
  existing Word Slide API.

## Intellectual-property guardrails

- Implement original code, artwork, audio, names, user-interface expression,
  rule descriptions, and branding.
- Do not reproduce another game's rulebook text, artwork, trade dress, code, or
  distinctive protected terminology without documented review and permission.
- Complete trademark clearance for Tinesty and proposed game names before
  public branding or store publication.
- Review copyright, trademark, and relevant patent considerations for games
  influenced by existing commercial products before release.
- Treat statements about whether a mechanic or expression is protectable as a
  legal-review question, not as an engineering assumption.

## Open decisions

The following decisions are intentionally unresolved:

- Trademark clearance and final adoption of the Tinesty name.
- The long-term deployment boundary between the Tinesty platform and individual
  games within this repository.
- EKS versus K3s for production deployment.
- Production identity providers and the final account-linking contract.
- Push-notification providers and device-token lifecycle management.
- The canonical shared match and turn data model.
- Global ranking and cross-game achievement rules.
- The supported house-rule options and compatibility policy for each game.
