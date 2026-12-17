# Decision authority and traceability registry

Status: Gate 0A recovery baseline, 2026-12-10. This registry identifies the
available decision families and their authority. It is not a claim that 595
individual verbatim approvals have been recovered.

## Precedence

When documents conflict, apply this order:

1. Later explicit owner approvals recorded in the current Tinesty repository.
2. `MASTER_SPECIFICATION.md` and `CONFLICT_RESOLUTION.md`.
3. Current topical specifications in `docs/games`, `docs/architecture`, and
   `docs/testing`.
4. Recovered source rulebooks for mechanics not revised by items 1–3.
5. Historical exports, planning handoffs, ADRs, and implementation notes.

Do not infer a missing rule from a commercial game, source-code behavior, an
illustrative interface, or a historical decision count. Block the affected
implementation and obtain an explicit decision.

## 2026-12-16 — Dickens gender and portrait consistency

- Automatically assigned Dickens identities pair female character names with
  female portraits and male character names with male portraits.
- The optional personality test asks the player to choose male or female
  before its ten personality questions and only returns a name and portrait
  from that selected group.
- Existing saved identities and historical game snapshots are not invalidated
  by this automatic-assignment rule.
- Settings must also allow a saved local player to select their own available
  Dickens character, compatible profile portrait, and portrait background.

## 2026-12-16 — expandable profiles and evolving play biographies

- A saved player profile can expand to show the supplied full-body portrait,
  the character's cataloged Dickens biography, and a separate Tinesty play
  biography.
- The Tinesty biography grows only from deduplicated completed-game history:
  games explored, completions, positive results, and computer opponents met.
  It uses cautious play-style language and does not claim to diagnose a
  person's real-world psychology.
- The derived history remains local, contains no new PII, is deleted with the
  player, and resets with local statistics. Existing profile and game schemas
  are unchanged.

## Decision families

| Family | Available authority | State | Traceability limitation |
|---|---|---|---|
| APP-001–209 | `MASTER_SPECIFICATION.md`, `CONFLICT_RESOLUTION.md`, roadmap and acceptance documents | Approved planning baseline, subject to open questions | Consolidated summaries are not a verbatim per-ID registry. |
| INF-001–029 | `docs/architecture/AWS_INFRASTRUCTURE.md` | Approved test-infrastructure plan; no provisioning authorized | Prices and provider behavior require current verification before approval. |
| RD-001–049 | `docs/games/RUN_DOWN.md` | Approved game design with named unresolved integration questions | Former Ten-Two designs are historical where they conflict. |
| FRU-001–065 | `docs/games/FRUSTRATION.md` | Approved game design with deterministic stalemate settlement; team-Elo details remain open | Stage image and original planning transcript are not present in Git. |
| Transport 1–244 | Recovered source under `docs/source/transport-tinesty/`; later shared overrides in `docs/games/TRANSPORT_TINESTY.md` | Historical mechanics baseline plus later controlling overrides | OPEN-01/09/10 and Phase 1 OPEN-15 are resolved; online OPEN-12/13/14 and release balancing remain. |
| Word Slide current behavior | Recovered architecture, roadmap, export, dictionary/replay implementation and tests | Working-source baseline, not yet verified after migration | No dedicated complete Word Slide rulebook or per-decision registry was recovered. |
| Investment Tinesty | `docs/games/INVESTMENT_TINESTY.md`, then the recovered source rulebook for unrevised mechanics | Approved draft-20 rules; local engine alignment implemented | Online portfolio, capital reservation, career settlement, and authoritative server adapter remain implementation work rather than unresolved rules. |
| Busted current behavior | Recovered `BUSTED.md` and implementation/tests in the source project | Source rulebook controls unrevised mechanics | Special scoring, hot-tile carry-over and AI review timing remain unresolved. |

The numerical ranges above total more than the historical tally when treated as
simple counts. That confirms the tally cannot be used as a completeness test;
some ranges summarize revisions, superseded entries, or overlapping records.

## Controlling cross-source resolutions

- By the owner's 2026-12-17 Investment Tinesty approvals, the controlling
  draw pools, global hand uniqueness, split/merger order, permanent dynasty
  slots, actual-legality end condition, three-state final outcome, 15-dynasty
  online portfolio, fictional-capital reservation, nonwinner forfeiture, draw
  restoration, unscaled economy, and 50% debt floor are recorded in
  `docs/games/INVESTMENT_TINESTY.md`. This supersedes conflicting recovered
  Investment wording. No-winner is distinct from a draw.

- By the owner's 2026-12-16 permanent navigation decision, every Tinesty
  screen uses one bottom navigation bar and no application-level top bar. The
  fixed destination order is Home, Matches, Friends, Awards, Settings. Home is
  the game library and uses the Tinesty **T** tile without a white background
  rather than a house. A contextual Back action is
  present in the bottom bar on non-library screens and preserves one-screen or
  library-fallback behavior. This supersedes the former secondary-screen top
  navigation and the former library top mark/overflow bar. See
  `docs/design/NAVIGATION.md`.

- By the owner's 2026-12-16 library and shared-piece refinement, the game grid
  appears before generated-player context; the **Choose a game** heading and
  shared Rules link are removed; every game card owns a circled question-mark
  rules/info control; all discrete physical game pieces show an approximately
  20%-deep lower edge; and active local saves may be individually removed from
  Matches after irreversible confirmation. Transport retains a flat connected
  20×20 topology map while its discrete inventory pieces use the shared depth.
  See `docs/design/GAME_LIBRARY.md` and
  `docs/design/SHARED_TILE_AND_APP_SHELL.md`.

- By the owner's 2026-12-15 source-authority decision,
  `/Users/nokolita/development/tinesty` and its Git remote are the sole source
  of truth for source, builds, native synchronization, installation, and
  deployment. The active container path is `/workspaces/tinesty`. The
  historical Word Slide directory is provenance-only and must fail closed for
  npm, Next, Capacitor, Gradle, and Xcode builds. See
  `docs/architecture/SOURCE_AUTHORITY.md`.

- By the owner's 2026-12-15 shared visual decision, physical playing pieces
  across Tinesty use the raised three-dimensional tile treatment documented in
  `docs/design/SHARED_TILE_AND_APP_SHELL.md`. Empty Word Slide/Investment board
  spaces remain recessed, while Transport's dense connected map remains flat
  to preserve route topology. The same record controls the approved home and
  game-screen navigation shells. Source-contract tests protect both decisions.

- By the owner's 2026-12-16 UI decision, Run Down and Frustration private
  hands allow direct drag-and-drop presentation-only tile reordering during
  normal play, without arrow controls, an Arrange button, or a separate
  arrangement mode. This supersedes Run Down RD-031's earlier prohibition on
  manual reorder and the short-lived arrow controls. The chosen display order
  must not mutate authoritative game state, tile identity, legal moves,
  randomness, persistence events, or turn history.

- By the owner's 2026-12-16 Frustration decision, the game automatically
  calculates every wild tile's represented rank and color from the selected
  combination or destination meld. When more than one new-run assignment is
  legal, the lowest legal consecutive run wins deterministically. The resolved
  representation becomes permanent when the play is committed; players no
  longer configure wild values or colors manually.

- By the owner's 2026-12-11 Frustration clarifications, a player goes out and
  immediately ends the round by either legally playing the final hand tile
  onto the table or discarding it. A discarded final tile is added to the
  discard pile before settlement. This supersedes the earlier FRU-013–015
  wording that retained the last tile and prohibited going out through a final
  discard.

- By the owner's 2026-12-12 Frustration decision, a round is a stalemate when a
  mandatory draw finds an empty stock with only the protected top discard, or
  when the same canonical committed position occurs for the third time. Score
  all remaining hands, advance completed stages, award no going-out credit or
  game win, rotate the starter, and deal the next round normally.

- By the owner's 2026-12-12 Transport decisions, the permanent route/lineage,
  severing, reconnection, DC branch, explicit ambiguous-connection, mixed-mode,
  and competitor-infrastructure rules in `docs/games/TRANSPORT_TINESTY.md`
  control OPEN-01. The same approval controls atomic bridge construction and
  recovery under OPEN-07. The owner approved the 12 fictional, versioned Phase
  1 map layouts and names across four geography families and three densities
  on 2026-12-13, together with the preset-progressive optional tutorials.
  The implementation represents these approved topology decisions through the
  logical-route/physical-layer boundary in
  `docs/architecture/TRANSPORT_ENGINE.md`; that representation adds no new
  gameplay decision and does not make crossing, rail, or shipping actions
  playable.

- By the owner's acceptance of the recommended remaining local-game decisions,
  Rapid/Major Construction use a separate fee-free placement allowance while
  retaining all mode and terrain costs and the operational-route requirement.
  Direct repositioning is an atomic two-normal-placement move of unfinished
  infrastructure with no source refund and full destination cost. These rules
  close Transport OPEN-07 and are controlling in
  `docs/games/TRANSPORT_TINESTY.md`.

- By the owner's 2026-12-12 acceptance of the recommended Transport economy
  and completion rules, fixed-quota resources, overflow/escrow handling,
  destination-only permanent reward ledgers, nonduplicating shared/DC
  economics, complete-round endgame boundaries, pinned-config asset basis,
  irreversible transaction checkpoints, and no Phase 1 local resignation now
  control the corresponding OPEN-02/03/04/05/06/08/11 scopes. The exact rules
  are recorded in `docs/games/TRANSPORT_TINESTY.md`.

- By the owner's 2026-12-16 identity decision, all human profiles and game
  seats use an independently selected Dickens character name, one of 30
  bundled Victorian portraits, and a curated solid background. The catalog
  exposes 228 player names and reserves the existing 12 Dickens AI names.
  Saved names are unique per device; portraits may repeat even in one match.
  Free-text naming remains unavailable. Games snapshot identity at creation;
  later profile edits affect only future games. Online display names will use
  the same nonunique model while stable player IDs/friend codes identify the
  account. Pre-Dickens profiles, local saves, and statistics may be retired.
  This supersedes the 2026-12-11 adjective-plus-animal and distinct-avatar
  decisions.
  Saved-player removal requires explicit irreversible confirmation, deletes
  that player's local saves and statistics, and retains at least one player.
  The owner's later 2026-12-16 decision makes identity assignment automatic:
  first launch and local game setup must not prompt for a persona. Settings may
  generate another identity or run an optional 10-question personality match.
  The saved portrait accompanies the player's name wherever that player is
  identified. Existing games retain their snapshotted identity. This
  supersedes the manual pre-launch chooser and temporary-seat customization.

- Initial release contains Word Slide, Investment Dynasty, Busted, Transport
  Tinesty, Run Down, and Frustration. Run Down replaces Ten-Two; Frustration
  replaces Dominoes; Dominoes is deferred.
- Existing routes, storage keys, database names, and package identifiers are
  compatibility identifiers until an approved migration changes them. A
  player-facing name change does not authorize destructive identifier renames.
- Android and iOS are the distribution targets. Browser execution is for local
  development and testing only; the AWS environment is API-only.
- Transactional native SQLite is the future authoritative local store. By the
  owner's 2026-12-10 decision, current pre-foundation game data does not need
  migration: Word Slide statistics/accomplishments and current Investment
  Tinesty/Busted offline saves may retire at cutover. Preferences and local
  player settings remain eligible for import. Legacy values must not be deleted
  before cutover merely because they are classified for retirement.
- The approved native implementation is `@capacitor-community/sqlite` 7.0.3
  with an unencrypted, schema-versioned `tinesty` database. Connections are
  serialized and opened/closed around each operation rather than held open.
  Browser development does not open SQLite. The bundled SQLCipher dependency
  requires app-store encryption-declaration review before release. By the
  owner's 2026-12-10 decision, retain this verified persistence foundation and
  complete the standard-encryption export determination/reporting workflow;
  do not replace it with a custom plain-SQLite bridge merely to avoid that
  release process.
- Compatibility import is native-only and includes validated preferences and
  local profiles in one transaction with a source-signature completion marker.
  It never imports current-version games/statistics or deletes source values.
- Named local profiles and supported preferences now use SQLite as their
  authoritative native repositories. Native writes commit SQLite first and only
  then refresh retained rollback mirrors and visible state. Corrupt native
  profile state enters explicit read-only Guest recovery; corrupt native
  preference state presents safe defaults and disables editing without reset.
- Explicit native recovery may force a validated atomic re-upsert from the
  preserved rollback source even when its import signature is unchanged. It
  does not delete or alter game saves, statistics, identifiers, credentials, or
  unrelated database rows, and reloads the client only after commit.
- Native TypeScript and Go engines are independently implemented and compared
  with golden fixtures. The recovered Transport Go/WebAssembly proof is
  historical implementation evidence, not the approved target architecture.
- Matches pin immutable rules, configuration, and map versions. Storage-schema
  migration must not silently change gameplay rules.
- Multiplayer is asynchronous without periodic polling or turn timers. Word
  Slide's in-game countdown remains a game mechanic and is not a multiplayer
  turn deadline.
- By the owner's 2026-12-11 decision, local player names and human game-seat
  identities are generated from curated preset avatars. No setup or profile
  flow accepts a typed player name. A privacy/pass-the-device confirmation is
  shown only when at least two local humans participate in the game.
- INF-001–029 supersedes the recovered December 9 AWS topology. The recovered
  deployment script must not be applied. Gate 2 uses the read-only
  `infra/aws/tinesty-test/foundation.py` validator/preview and separately
  guarded `provision.py`. The latter requires an exact account/cost phrase,
  repeats validation before mutation, has no destroy path, and remains
  unexecuted. The separately guarded K3s SSM bootstrap pins and verifies the
  approved ARM64 release and the base manifests encode restricted namespaces,
  retained static volumes, network isolation, and DNS-01 HTTPS. Neither remote
  path has run. Independent digest-pinned PostgreSQL, migration, and API charts
  now enforce resource limits, explicit backup acknowledgement, advisory-locked
  migrations, and HTTPS-only routing without committing Secrets. Provisioning,
  bootstrap, publishing, and deployment still require separate explicit approval.
- Only fictional, non-redeemable game currency is permitted. There is no
  real-money wagering, prize, or purchasable career wealth.

## Unresolved authority gaps

See `OPEN_QUESTIONS.md`. Material blockers include the missing dedicated Word
Slide rulebook, Investment endgame and portfolio edge cases, remaining
Transport OPEN items and shared-economy reconciliation, Busted balance details,
Frustration team-resignation Elo, platform settlement edge cases, exact app
identifiers, performance thresholds, monetization/provider requirements, and
trademark/art/audio clearance.
