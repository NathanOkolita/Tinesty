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

## Decision families

| Family | Available authority | State | Traceability limitation |
|---|---|---|---|
| APP-001–209 | `MASTER_SPECIFICATION.md`, `CONFLICT_RESOLUTION.md`, roadmap and acceptance documents | Approved planning baseline, subject to open questions | Consolidated summaries are not a verbatim per-ID registry. |
| INF-001–029 | `docs/architecture/AWS_INFRASTRUCTURE.md` | Approved test-infrastructure plan; no provisioning authorized | Prices and provider behavior require current verification before approval. |
| RD-001–049 | `docs/games/RUN_DOWN.md` | Approved game design with named unresolved integration questions | Former Ten-Two designs are historical where they conflict. |
| FRU-001–065 | `docs/games/FRUSTRATION.md` | Approved game design with unresolved stalemate and team-Elo details | Stage image and original planning transcript are not present in Git. |
| Transport 1–244 | Recovered source under `docs/source/transport-tinesty/`; later shared overrides in current specifications | Historical mechanics baseline plus later controlling overrides | OPEN-01–15 and shared-economy reconciliation still block affected gameplay. |
| Word Slide current behavior | Recovered architecture, roadmap, export, dictionary/replay implementation and tests | Working-source baseline, not yet verified after migration | No dedicated complete Word Slide rulebook or per-decision registry was recovered. |
| Investment Dynasty current behavior | Recovered `INVESTMENT_DYNASTY.md` and implementation/tests in the source project | Source rulebook controls unrevised mechanics | Later platform economy, persistence, resignation, portfolio and naming decisions require reconciliation. |
| Busted current behavior | Recovered `BUSTED.md` and implementation/tests in the source project | Source rulebook controls unrevised mechanics | Special scoring, hot-tile carry-over and AI review timing remain unresolved. |

The numerical ranges above total more than the historical tally when treated as
simple counts. That confirms the tally cannot be used as a completeness test;
some ranges summarize revisions, superseded entries, or overlapping records.

## Controlling cross-source resolutions

- By the owner's 2026-12-11 Frustration clarifications, a player goes out and
  immediately ends the round by either legally playing the final hand tile
  onto the table or discarding it. A discarded final tile is added to the
  discard pile before settlement. This supersedes the earlier FRU-013–015
  wording that retained the last tile and prohibited going out through a final
  discard.

- By the owner's 2026-12-11 clarification, local-player and local game-seat
  names use a generated positive adjective plus animal. The animal is the
  curated selectable avatar; changing a name regenerates the adjective and
  never opens free-text input. Avatars must be distinct within a local match.
  Saved-player removal requires explicit irreversible confirmation, deletes
  that player's local saves and statistics, and retains at least one player.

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
Slide rulebook, Investment endgame and portfolio edge cases, Transport OPEN
items and shared-economy reconciliation, Busted balance details, Frustration
stalemate and team-resignation Elo, platform settlement edge cases, exact app
identifiers, performance thresholds, monetization/provider requirements, and
trademark/art/audio clearance.
