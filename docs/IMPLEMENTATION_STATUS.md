# Implementation status

## 2026-12-17 — remaining game-rule recommendation audit

- Audited Busted, Frustration, Word Slide, and Transport against the recovered
  rulebooks, current engines, shared platform rules, and open-question list.
- Produced a bounded recommendation set for the remaining material gameplay
  and online-authority decisions. It is explicitly non-authoritative until the
  owner accepts it.
- Identified legacy Word Slide version-trust and casual/timed validator gaps
  for post-approval correction; no runtime behavior changed in this audit.
- See `docs/migration/GATE_3_REMAINING_GAME_RULE_RECOMMENDATIONS.md`.

## 2026-12-17 — Investment Tinesty draft-20 rules alignment

- Recorded the owner's accepted coordinate draw, split/merger, optional
  endgame, no-winner, online portfolio, and fictional-capital decisions in the
  controlling `docs/games/INVESTMENT_TINESTY.md` specification.
- Draft 20 now distinguishes a decisive winner, a tied draw, and no eligible
  winner. The last case is no longer mislabeled as a draw in the engine or
  result screen.
- Exchanged coordinates cannot be immediately redrawn as their replacement.
  Existing globally unique hands, 25/75 draw pools, split/merger behavior,
  permanent dynasty slots, and legal-state endgame remain intact.
- Online portfolio/reservation/career settlement is approved but remains
  bounded to the future authoritative Investment server adapter.
- Focused tests pass 37/37, the full game suite passes 427/427, and lint plus
  the 20-route production build pass. No dependency, schema, API, device, AWS,
  deployment, publication, or cost changed.
- See `docs/migration/GATE_3_INVESTMENT_RULES_DRAFT_20.md`.

## 2026-12-16 — expandable player profiles and play biographies

- Home and Settings expose an expandable saved-player profile.
- The expanded profile renders the selected full-body Victorian artwork, the
  source Dickens character/book biography, and a separate evolving Tinesty
  play biography.
- All six local games feed the existing idempotent career-result path. The
  derived profile record counts completed games, game variety, positive
  results, and distinct AI opponents without storing PII or claiming a
  real-world psychological assessment.
- Personality records use the existing native `statistics` repository and
  browser-development mock. They are deleted with a profile and by the
  existing lifetime-statistics reset; no schema migration is required.
- Focused personality and repository tests, full lint, the 20-route production
  build, guarded native sync, Android and signed iOS builds, embedded source
  marker checks, data-preserving installs, and launches pass on Pixel and iPad.

## 2026-12-16 — automatic Dickens identity and portrait continuity

- First launch creates a saved Dickens profile without an identity prompt.
- Automatic assignment selects a portrait from the same male or female group
  as the assigned Dickens character.
- Local setup assigns the active profile first and fills remaining human seats
  from saved/generated identities without setup customization.
- Settings supports random replacement and an optional 10-question match. The
  match asks male or female first and filters the result to that selection.
- Settings also exposes manual character, compatible portrait, and background
  selection for every saved local profile.
- Stored portraits accompany names on Home, Settings, Matches, Friends, local
  careers, and online Run Down player cards.
- Existing games keep snapshotted identities; no save/schema version changed.
- Production web build, guarded native synchronization, Android/iOS device
  builds, data-preserving installs, and launches pass on the connected Pixel
  and iPad.

## 2026-12-16 — direct hand reordering and contextual Frustration wilds

- Run Down and Frustration no longer require a separate Arrange-hand mode;
  direct pointer/touch drag-and-drop arrangement stays available during normal
  private-hand interaction. Visible one-position arrow controls are removed.
- Frustration automatically resolves each wild's represented rank and color
  from the selected meld or extension target. Ambiguous new runs choose the
  lowest legal consecutive run deterministically, and committed assignments
  remain permanent.
- All 47 focused Frustration, Run Down, and tile-order tests pass, as do
  TypeScript compilation, lint, and the 20-route production build. The full
  suite passes 414/415; its only failure is the unrelated existing Transport
  raised-route-tile source-contract expectation.
- Guarded native sync, Android and signed iOS builds, data-preserving
  replacement installs, and launches pass on the connected Pixel and iPad.

## 2026-12-16 — Dickens human identity migration

- Human profiles now select a Dickens character name, one of 30 transparent
  Victorian portraits, and one of 10 solid backgrounds independently.
- The 228 player names exclude the unchanged 12-person AI roster. Names are
  unique per device; portraits may repeat within a match.
- New Busted, Investment Tinesty, Run Down, Frustration, and Transport games
  snapshot name/portrait/background into their saved player records.
- SQLite schema version 2 retires incompatible pre-Dickens profiles, saves,
  and statistics and stores explicit profile portrait/background rows.
- Development online identity summaries and privacy-minimal account contracts
  now carry the same Dickens portrait/background model; stable player and
  friend-code identifiers remain authoritative when display names repeat.
- Focused identity/persistence tests, all 415 TypeScript tests, TypeScript
  compilation, lint, the production build, and focused Go auth/platform
  contract tests pass. Physical-device visual acceptance remains.

## 2026-12-16 — setup defaults and complete Run Down library art

- Fresh local setup puts the current saved profile in human seat one.
- Fresh computer rosters shuffle the approved unique Dickens opponents rather
  than always choosing Herbert Pocket first; Intermediate remains the default.
- The Run Down library asset now shows the complete outer tile and cyan `2`
  tile with centered contain rendering.
- The complete 415-test suite plus final 20 focused tests, lint, production
  build, native sync/builds, installs, and launches pass on Pixel and iPad.
- See `docs/migration/GATE_3_SETUP_DEFAULTS_AND_RUN_DOWN_ARTWORK.md`.

## 2026-12-16 — Busted one-tap resume and draft-2 recovery

- The Matches **Resume** action now carries the exact Busted save ID and opens
  that game directly instead of stopping on Busted setup.
- A deliberately narrow migration restores `high-roller-draft-2` saves only
  when no carry-over score is active. It preserves all scores, rolls, keeps,
  tiles, turn order, and history; adds deterministic approved AI identity plus
  the later carry-roll field; and then passes the complete draft-5 validator.
- Ambiguous draft-2 carry states still fail closed rather than guessing whether
  the required new roll occurred.
- The focused 23-test Busted/Matches suite, complete TypeScript suite, lint,
  production build, guarded native sync, both native builds, installations, and
  launches pass on the connected Pixel and iPad.
- See `docs/migration/GATE_3_BUSTED_ONE_TAP_RESUME_RECOVERY.md`.

## 2026-12-16 — deep physical tiles, contextual game help, and save removal

- Every discrete physical game piece now uses a responsive 7–12 px lower edge,
  top highlight, and cast shadow approximating the approved 20% tile depth.
  Pressing compresses the edge and selection retains it. Transport keeps its
  connected topology flat while showing discrete route inventory as a tile.
- Home now begins with the six-game grid. Generated-player/match context follows
  it; the Choose-a-game heading and shared Rules link are removed; and each card
  has its own circled question-mark link to that game's bundled guide.
- Matches can irreversibly remove one active local save after confirmation. The
  delete is scoped to both save ID and owning profile and preserves the save on
  any storage error.
- All 411 TypeScript tests, lint, the 20-route build, focused portrait
  phone/tablet navigation acceptance, guarded native sync, both native builds,
  source-marker checks, installs, and launches pass on the Pixel and iPad.
- See `docs/migration/GATE_3_DEEP_TILES_LIBRARY_HELP_AND_LOCAL_SAVE_REMOVAL.md`.

## 2026-12-16 — permanent bottom-only navigation

- Every route now uses one shared bottom application bar; the former library
  header and secondary-screen top navigation have been removed.
- The fixed destinations are Home, Matches, Friends, Awards, and Settings.
  Home is the game library and uses the purple Tinesty **T** tile directly on
  the navigation surface, without a white icon background.
- Every non-library route receives a contextual bottom-bar Back action while
  Android system Back preserves the same history/library fallback policy.
- The Settings API-status dot, safe-area spacing, accessible route labels, and
  the approved six-card library remain intact.
- Thirteen focused navigation/design tests, lint, the 20-route production
  build, and all 32 portrait phone/tablet local-game lifecycle scenarios pass.
  The authoritative source guard, Capacitor sync, Android/iOS builds, embedded
  source markers, installations, and launches pass on the connected Pixel and
  iPad.
- The approved Run Down library artwork is inset and optically centered so its
  edge-heavy composition is no longer clipped on phone or tablet. Focused
  source-contract tests, lint, the 20-route build, guarded native sync, both
  native builds, marker checks, and fresh installs/launches pass on both devices.
- See `docs/design/NAVIGATION.md` and
  `docs/migration/GATE_3_BOTTOM_NAVIGATION_UNIFICATION.md`.

## 2026-12-15 — sole source/build authority

- `/Users/nokolita/development/tinesty` is verified as the sole host source,
  with `https://github.com/NathanOkolita/tinesty.git` as its remote.
- The active devcontainer now mounts that repository at the unambiguous
  `/workspaces/tinesty`; the three historical Word Slide containers are
  stopped.
- The historical repository is preserved but fails closed through npm, Next,
  Capacitor, direct Gradle, and direct Xcode build entry points.
- Host/container authority guards pass, and current Android/iOS artifacts carry
  the authoritative bundled marker.
- See `docs/architecture/SOURCE_AUTHORITY.md`.

## 2026-12-15 — shared tile and app-design recovery

- Restored the shared raised physical-tile treatment to Word Slide normal,
  Lightning, Waterfall, and Investment Tinesty pieces without raising empty
  board spaces or Transport's topology map.
- Audited the approved library, navigation, portrait, API-status, theme, and
  audio/settings decisions; they remain aligned in the authoritative client.
- Added a controlling design record and source-contract regression tests so
  these decisions are no longer dependent on chat memory.
- All 406 TypeScript tests, lint, the 20-route production build, authoritative
  Capacitor sync, Android build, and signed iOS build pass. Both devices were
  unavailable for installation of this particular build.
- See `docs/design/SHARED_TILE_AND_APP_SHELL.md` and
  `docs/migration/GATE_3_TILE_AND_APP_DESIGN_RECOVERY.md`.

## 2026-12-15 — library artwork and mobile build-origin recovery

- The owner-approved Busted, Transport Tinesty, and Run Down library artwork
  replaces only those three prior PNGs; the authoritative compact library and
  navigation shell are unchanged.
- Exact artwork digests and an authoritative-repository/mobile-bundle marker
  prevent another native sync from the historical Word Slide workspace.
- All 403 TypeScript tests, lint, the 20-route build, Capacitor sync, both
  native builds, and final native-bundle origin/artwork checks pass. The
  recovered build is installed and launched on Android and installed on iPad;
  the iPad remote-launch service timed out after installation.
- See `docs/migration/GATE_3_LIBRARY_ARTWORK_AND_BUILD_ORIGIN_RECOVERY.md`.

## 2026-12-15 — shared physical tiles and reorderable private hands

- Run Down, Frustration, and Busted use one raised-tile visual language; only
  actual selections receive a selection outline.
- Run Down and Frustration now have explicit presentation-only private-hand
  arrangement controls. Engine state and history remain unchanged.
- Tinesty is the sole source/build repository; the old recovery workspace is
  not an implementation dependency.
- All 401 TypeScript tests, lint, the 20-route production build, and portrait
  headless acceptance pass. Capacitor sync and both native builds pass; the
  update is installed/running on Android, while iPad install awaits reconnect.
- See `docs/migration/GATE_3_SHARED_TILE_SURFACES_AND_HAND_ARRANGEMENT.md`.

## 2026-12-15 — native session, social requests, and playable Run Down matches

- A shared React session provider now restores and rotates native refresh
  credentials through Keychain/Keystore while retaining access credentials in
  memory only. Development browser identity remains ephemeral and production
  disabled.
- Matches and Friends now use the authenticated platform session for friend
  request send/list/accept/decline, Run Down invitations, authoritative turns,
  conflict refresh, terminal results, positive-only careers, and rematches.
- Hidden Run Down play now commits an opaque board position, so hidden tile
  identifiers cannot disclose future values.
- The shared online shell applies to all six games. Only Run Down is enabled
  for online turns until each other game receives its own versioned Go rules
  adapter and private-state projection; local gameplay is unchanged.
- See `docs/migration/GATE_3_NATIVE_SESSION_AND_RUN_DOWN_MATCH_EXPERIENCE.md`.
- All 399 TypeScript tests, lint, the 20-route build, complete Go tests/vet,
  disposable PostgreSQL integration, Capacitor sync, and both native builds
  pass. Android installed/launched foreground; iPad installed but automated
  launch was blocked by its locked state. Two-device online exchange remains.

## 2026-12-15 — authenticated Run Down online slice

- Provider-neutral opaque session runtime, rotating refresh credentials, authenticated platform handlers, server-owned Run Down validation, private-state redaction, revision/idempotency enforcement, and real development API loading for Matches/Friends are implemented.
- The Go engine covers private setup and complete human play/pickup mechanics; Apple/Google native assertion acquisition and verification remain separate provider-enrollment work.
- PostgreSQL integration evidence covers auth rotation/reuse revocation, authorization, idempotency, stale revisions, and private setup views.
- A 600-game isolated Busted campaign produced 150 samples per opponent without failure and confirms Ralph/Herbert remain low outliers; no balance value changed.
- All 396 TypeScript tests, lint, the 19-route build, Go tests/vet, PostgreSQL integration test, Capacitor sync, and both native builds pass. Android installed/launched/verified foreground; iPad installed, with automated launch blocked by its locked state.
- No AWS resource, deployment, publication, or cost changed. See `docs/migration/GATE_3_AUTHENTICATED_RUN_DOWN_ONLINE_SLICE.md`.

## 2026-12-14 — per-seat careers, achievements, and online platform boundary

- Human seats in all five local multiplayer games can bind to distinct saved local profiles; results are recorded idempotently for each bound profile without guessing unbound pass-around seats.
- Positive-only careers now include one game-specific victory achievement per multiplayer game, in addition to completion and defeated-opponent milestones.
- All five multiplayer result screens use one shared same-setup rematch/change-setup action component.
- Matching Go/TypeScript contracts now define asynchronous matches, revisioned/idempotent turns, careers, friends, and invitations. A non-destructive PostgreSQL migration adds the provider-neutral persistence boundary.
- Authentication runtime, HTTP handlers, authorization, provider integration, live API calls, and AWS deployment remain intentionally unimplemented and unexecuted.
- All 392 TypeScript tests, 32 portrait phone/tablet lifecycle tests, the complete Go suite/vet, lint, the 19-route production build, a disposable PostgreSQL migration application, Capacitor sync, both native builds, Android install/launch, and iPad install pass. Automated iPad launch was blocked only by the locked device.
- See `docs/migration/GATE_3_PROFILE_CAREERS_ACHIEVEMENTS_AND_ONLINE_CONTRACT.md`.

## 2026-12-14 — shared local careers and rematch consistency

- Five local multiplayer games now record positive-only, idempotent per-profile careers in the existing statistics store.
- The Statistics page presents completed games, attributable wins, personal bests, completion milestones, and AI opponents played/defeated while retaining Word Slide's existing detailed statistics.
- Result screens now offer same-setup rematches and a separate change-setup path.
- Busted AI personality extremes are bounded using the prior calibration evidence; scoring rules are unchanged.
- The repeated five-seed campaign moved Busted's Herbert/Betsey results from 0/11 to 3/5 wins; Ralph remains a zero-win outlier and stays flagged rather than being silently normalized.
- See `docs/migration/GATE_3_LOCAL_CAREERS_REMATCH_AND_AI_REFINEMENT.md`.
Date: 2026-12-14
Gate 0 read-only audit, Gate 0A source-document recovery, Gate 0B provenance import, and Gate 0C executable-baseline verification are complete. Gate 1 toolchain/dependency remediation, shared-shell/game-registry, persistence compatibility, local-profile/guest, accessibility/settings, shared AI-roster/panel, preference/profile recovery/export/import, native SQLite foundation, preference/profile import, authoritative native local-profile repository, authoritative native preference repository, rollback recovery, local retention/selective reset, and app-store encryption review slices are complete and locally verified. Android first-launch, unchanged-relaunch, injected-corruption, and forced-recovery persistence acceptance is verified on a physical Pixel 10 Pro XL. iOS build/install, unchanged-relaunch, authoritative reads, and connection lifecycle are verified on a physical iPad Pro. Exactly 240 source files are present and hash-verified. The current local client evidence is 381 passing TypeScript tests, lint, a 19-route production build, the complete passing Go suite, a 216-game Transport matrix with acquisition telemetry, the executable 12-map review, the 12-map strict balance smoke audit, and the unified local-game verifier. Transport gameplay uses a compact turn dock, a single board-view selector, contextual route-action tabs, collapsed secondary controls, and bottom decision sheets while preserving the existing board and `transport-local-31` rules. The balance audit found and verified a stale countdown-boundary completion defect; completion now uses the same adjusted final-round value that strict replay derives. Current UI source is synchronized into both native projects, installed and running on the Pixel, and installed on the iPad; the balance/endgame source correction has not yet been resynchronized. See `docs/migration/GATE_3_TRANSPORT_BALANCE_AUDIT_AND_ENDGAME_FIX.md` and `docs/migration/GATE_3_TRANSPORT_GAMEPLAY_UI_SIMPLIFICATION.md`.
- Tinesty repository: planning history plus the committed Gate 0A authority-recovery checkpoint on branch `codex/migrate-word-slide-baseline`.
- Word Slide source: local recovery working tree has no commits or remote refs; the original directory remains untouched. Its approved 240-file snapshot is now imported with exact hashes and destination evidence in `docs/migration`.
- Recovered documentation: current Word Slide architecture/rulebooks/exports, original 14-file Transport archive, and later reviewed Transport overlay are preserved under `docs/source` with a checksum manifest.
- Decision authority: `DECISION_REGISTRY.md` now records precedence, available decision families, controlling cross-source resolutions, and traceability limits. The historical 595 tally remains unverified.
- Word Slide: substantial playable implementation found; current behavior remains unverified by this migration gate.
- Investment Dynasty and Busted: substantial playable local implementations and tests found; current behavior remains unverified by this migration gate.
- Transport Tinesty: rules version `transport-local-31` provides the playable local portrait preview with the approved hostile lifecycle and ordinary, Hostile Takeover, and Corporate Takeover acquisition paths. Fixed-price reservation, post-income defense, reactive protection, route/facility locking, atomic ownership transfer, protection removal, storage overflow, three-round immunity, final-turn targeting, strict replay, human controls, deterministic takeover-card use, conservative public-state ordinary-acquisition strategy, optional preset-progressive tutorials, and the approved version-pinned Phase 1 map set are implemented. Existing construction, crossings, repositioning, milestones, economy, facilities, protection, trading, scoring, inspection, save/resume, fixed-resource, configured-cap, and natural-endgame behavior remains intact. See `docs/migration/GATE_3_TRANSPORT_ACQUISITIONS.md` and `docs/migration/GATE_3_TRANSPORT_PLAYTEST_POLISH.md`.
- Transport gameplay presentation: the board remains the primary surface. A compact turn dock exposes current state and primary actions; overlays use one selector; selected-route controls use applicable action tabs; secondary systems and standings are collapsed; blocking decisions use bottom sheets. Six portrait phone/tablet lifecycle scenarios, all 377 TypeScript tests, lint, and the 19-route build pass. The synchronized update built and installed on Android/iPad; Android launched and remained live, while iPadOS still requires explicit developer-profile trust before launch. See `docs/migration/GATE_3_TRANSPORT_GAMEPLAY_UI_SIMPLIFICATION.md`.
- Transport balance audit: a strict analyzer now supports map-wide smoke, representative, and exhaustive modes across every approved comparison dimension. The first smoke audit found a stale countdown-boundary completion check on a moderate four-player game; the boundary-adjusted final round now controls completion and strict replay consistently. Twelve all-map smoke games, all 381 TypeScript tests, lint, and the 19-route build pass. No balance value changed. See `docs/migration/GATE_3_TRANSPORT_BALANCE_AUDIT_AND_ENDGAME_FIX.md`.
- Transport interaction completion: local human turn submission now requires an explicit review of current actions, unused construction/development allowances, and projected next-turn net income. Completed games keep the final board visible and provide per-player connected-town, transportation mix, facility, card-use, income, maintenance, development-spend, material-activity, and fictional-wealth detail. The portrait board offers public ownership, type, town-connection, route-profitability, distribution-center-coverage, resource, development, and protection overlays, filtered by preset. Computer turns retain their validated automatic commit path. See `docs/migration/GATE_3_TRANSPORT_TURN_REVIEW_AND_RESULTS.md`.
- Transport board/help parity: the portrait 20×20 board has fit, 100–300% zoom, pan, village focus, selected-route focus, and preset-aware public overlays. The bundled searchable guide and contextual rules describe the complete current v29 boundary, including Rapid/Major Construction and direct repositioning, and distinguish only unresolved hostile effects as unavailable. Focused phone/tablet production-export acceptance passes. See `docs/migration/GATE_3_TRANSPORT_BOARD_VIEWPORT_AND_GUIDE_PARITY.md` and `docs/migration/GATE_3_TRANSPORT_TURN_REVIEW_AND_RESULTS.md`.
- Run Down: deterministic local engine, portrait UI, computer/pass-around play, strict save validation, and SQLite/browser resume are implemented and locally verified.
- Shared avatars and cross-game AI: original generated 22-animal and 12-opponent atlases replace emoji/text placeholders through common accessible renderers. Setup, private human handoff, AI turns, score/result lists, and major player-detail surfaces now retain consistent identity across the multiplayer games. A five-seed rotated campaign completed 60 games per engine and 15 samples per opponent across all five multiplayer engines without validation failure; no balance value changed, and the Busted outlier is retained for review. All 384 TypeScript tests, lint, the 19-route production build, native synchronization, both native builds, and data-preserving Pixel/iPad installs and launches pass. Human visual/screen-reader acceptance remains. See `docs/migration/GATE_3_SHARED_AVATARS_AND_AI_CALIBRATION.md`.
- Frustration: deterministic local engine, portrait pass-around/computer/team UI, all nine stage recipes, wild/meld/turn/round/scoring rules, stage-aware deterministic computer turns with shared presentation-speed control, strict save validation, SQLite/browser resume, seeded campaign stress runner, and approved deterministic stalemate settlement are implemented and locally verified.
- Unified local verification: one deterministic command exercises Run Down, Busted, Investment Tinesty, bounded Frustration computer play, two strictly replayed human road turns on every Transport candidate map per seed, and completed Transport computer games in every geography family. The current three-seed smoke gate reports 72 other-game runs, 36 Transport map probes, and 12 completed Transport games with zero engine failures. See `docs/migration/GATE_3_UNIFIED_LOCAL_GAME_VERIFICATION.md` and `docs/migration/GATE_3_TRANSPORT_LOCAL_COMPUTER_PLAY.md`.
- Local Matches hub: active shared-repository saves for the selected local profile now appear together on Matches and route back to the existing resume flow. Every current local engine publishes a stable public progress label, and the list renders only game-specific allowlisted formats; unrecognized metadata is omitted without reading private state. The metadata-only list is profile-isolated and recovery-safe; online behavior is unchanged.
- AWS: recovered scaffold conflicts with INF-001–029 and must not be applied; no resource, account or cost changes occurred.
- Local build tooling (APP-207 bounded scope): npm 11.12.1 is pinned in the devcontainer; stable persistent npm/Next/Go caches and lockfile-aware setup are verified. Warm production build time improved from 207 to 86 seconds and warm Go tests from 255 to 21 seconds on this workstation.
- Dependency security: Capacitor is aligned at 7.6.11 and Next.js/ESLint config at 16.5.1. Explicit compatible transitive updates reduce npm audit from 17 findings to 3 (0 critical, 1 high, 2 moderate). Remaining `glob`/nested `minimatch` and `tar` findings are Capacitor CLI development-tool transitives requiring incompatible parent/major changes; no automatic audit fix or forced override was used.
- Shared client shell (APP-072–085 bounded scope): the existing home/back/leaderboard/settings navigation is extracted from Word Slide state into a reusable shell with behavior preserved. The client registry now represents the approved six launch games, keeps existing compatibility IDs/routes, and withholds routes for unimplemented games. Four registry compatibility tests are included; see `docs/migration/GATE_1_APP_SHELL_AND_GAME_REGISTRY.md`.
- Persistence compatibility (APP-072–085 bounded scope): all 25 durable browser-storage keys, including Transport tutorial enablement/completion, are centralized, classified, and readable through a non-destructive raw snapshot contract. The owner waived migration of current-version game data; preferences and local-player settings remain import candidates. See `docs/migration/GATE_1_PERSISTENCE_COMPATIBILITY.md`.
- Local profiles (APP-072–085 bounded scope): versioned named local players, active-player selection, and transient Guest mode are available in Settings. Corrupt profile data is preserved for recovery and falls back to Guest without overwrite. Existing saves/statistics remain untouched; see `docs/migration/GATE_1_LOCAL_PROFILES.md`.
- Frustration hand-selection fix (2026-12-11): successful actions clear prior selections and placement/discard commands accept only selected IDs still present in the current hand. This removes false current-hand errors after adding tiles to existing sets or runs. All 217 TypeScript tests, lint, and the 19-route production build pass.
- Frustration final-discard rule (owner clarification, 2026-12-11): discarding the final hand tile now adds it to the discard pile and immediately settles the round for human and computer players. This replaces the earlier retain-final-tile behavior, increments the local rules version to `frustration-local-2`, and is covered by round-state, winner, hand-empty, discard-pile, and 108-tile-conservation assertions. All 217 TypeScript tests, lint, the 19-route production build, native sync, signed iPad build, install, and launch pass.
- Frustration two-path round finish clarification (owner clarification, 2026-12-11): a player goes out by either legally playing the final hand tile onto a table meld or discarding it. Direct regression tests verify both settlement paths, their different discard-pile effects, empty winning hands, and 108-tile conservation. All 218 TypeScript tests, lint, the 19-route production build, native sync, signed iPad build, install, and launch pass.
- Per-seat AI configuration (APP-013/202–203): Run Down and Frustration setup now selects a unique approved Dickens opponent and independent Beginner/Intermediate/Expert difficulty for every computer seat, with unique randomization. Identity/difficulty persist on each computer player and strict validators reject cross-kind fields, mismatched names, invalid levels, and duplicate opponents. Run Down consumes per-seat difficulty; Frustration adds bounded distinct legal policies without hidden information. Both preview save versions advance and older saves fail closed. All 222 TypeScript tests, lint, the 19-route build, and the 240-game verification pass. See `docs/migration/GATE_3_PER_SEAT_AI_CONFIGURATION.md`.
- AI calibration and presentation (APP-013/202–203): a reusable rotated-seat evaluator compares equal Beginner/Intermediate/Expert samples for Run Down and Frustration, reports bounded campaigns honestly, and drove legal-information-only policy tuning. The 25-seed calibration produces the intended directional progression in both engines. Computer summaries and thinking screens now share a difficulty/personality badge. Long simulation also exposed and fixed an invalid all-wild Frustration run candidate. All 224 TypeScript tests, lint, the 19-route build, the 240-game verification, Capacitor sync, Android build/install/launch, and signed iPad build/install pass. Automated iPad launch was blocked only by its locked state. See `docs/migration/GATE_3_PER_SEAT_AI_CONFIGURATION.md`.
- Shared AI turn presentation (APP-013/202–203): Run Down and Frustration use one opponent/difficulty/personality turn card. **Play now** skips the configured delay through the same deterministic command as automatic advancement, while hidden hands remain private. A shared turn-keyed gate guarantees that timer/tap races and rapid repeated taps advance exactly once. All 226 TypeScript tests, lint, the 19-route build, Capacitor sync, Android build/install/launch, and signed iPad build/install pass; final visual iPad acceptance remains after a device-tunnel launch timeout. See `docs/migration/GATE_3_SHARED_AI_TURN_PRESENTATION.md`.
- Superseded generated local identities (2026-12-11): the former adjective +
  animal identity model is retained here only as historical evidence. The
  controlling 2026-12-16 Dickens identity decision above replaces it.
- Accessibility/settings (APP-072–085 bounded scope): shared haptics, high-contrast, reduced-motion, and AI-presentation-speed preferences are available. Word-completion vibration respects the haptics preference. Current-version game data is marked for retirement at persistence cutover rather than import; no value was deleted. See `docs/migration/GATE_1_ACCESSIBILITY_SETTINGS.md`.
- AI roster/shared panels (APP-013, APP-072–085, APP-202–203 bounded scope): the approved Dickens roster has stable IDs, names, personalities, and deterministic seat assignment. New Investment Tinesty and Busted offline games use roster names without changing rules or save shapes. A shared collapsible panel now backs primary details/rules/history sections. Portraits, difficulty, and personality-driven decisions remain future work; see `docs/migration/GATE_1_AI_ROSTER_AND_SHARED_PANELS.md`.
- Recovery export (APP-072–085 bounded scope): Settings can export a versioned JSON recovery file containing only exact raw preferences and local-player settings. Current-version games, scores, accomplishments, identifiers, ad state, and credentials are excluded. Import is intentionally deferred to the authoritative SQLite store; see `docs/migration/GATE_1_RECOVERY_EXPORT.md`.
- Recovery import (APP-072–085 bounded scope): Settings now strictly validates and confirms a versioned recovery file before atomically replacing supported preferences and restoring profiles. Profiles absent from the file are pruned only when no save/statistic references them; the post-commit mirror comes from authoritative read-back. Local tests/build and Android installation pass; physical file-selection/import acceptance remains. See `docs/migration/GATE_1_RECOVERY_IMPORT.md`.
- Local retention/reset (APP-072–085 bounded scope): completed/abandoned saves default to 365-day retention with 30/90/180/365/unlimited options. Active saves and lifetime data are excluded from automatic cleanup. Separately confirmed reset actions isolate completed games, statistics, preferences, and unprotected profiles. Physical destructive acceptance remains. See `docs/migration/GATE_1_LOCAL_RETENTION_AND_RESET.md`.
- Store encryption review: the owner approved retaining the verified Capacitor SQLite/SQLCipher foundation and completing standard-encryption export determination/reporting. Apple counts linked third-party libraries, so the plist remains undeclared until the publisher completes the current questionnaire and territory determination. See `docs/migration/GATE_1_APP_STORE_ENCRYPTION_REVIEW.md` and `docs/runbooks/APP_STORE_ENCRYPTION_COMPLIANCE.md`.
- Native SQLite (APP-072–085 bounded scope): `@capacitor-community/sqlite` 7.0.3 provides an Android/iOS-only schema-versioned store. Every serialized operation opens, initializes, performs its transaction, and closes/releases the connection; browser development is a no-op. The plugin and both native builds are verified. No legacy value has moved or been deleted; see `docs/architecture/LOCAL_PERSISTENCE.md` and `docs/migration/GATE_1_SQLITE_FOUNDATION.md`.
- Preference/profile import (APP-072–085 bounded scope): after profiles are ready, native startup validates eligible values and atomically upserts profiles, typed preferences, active-profile selection, and a source-signature marker. Unchanged input is a no-op; source bytes remain untouched. Tests prove that game data and identifiers are excluded. Native-device execution remains acceptance work; see `docs/migration/GATE_1_PREFERENCE_PROFILE_IMPORT.md`.
- Local-profile repository (APP-072–085 bounded scope): Android/iOS now read validated named profiles and active selection from SQLite, commit profile changes there first, then update the retained rollback mirror. Corrupt native rows trigger explicit read-only Guest recovery rather than reset. Browser development remains on its local mock. Device acceptance remains; see `docs/migration/GATE_1_LOCAL_PROFILE_REPOSITORY.md`.
- Preference repository (APP-072–085 bounded scope): Android/iOS now read validated supported preferences from SQLite and commit preference changes there before refreshing exact rollback mirrors and UI state. Theme reset is one transaction. Invalid native preference rows show safe defaults and explicitly disable edits without overwriting recovery data. Browser development remains on its local mock. Device acceptance remains; see `docs/migration/GATE_1_PREFERENCE_REPOSITORY.md`.
- Rollback recovery (APP-001–023, APP-072–085 bounded scope): a native recovery warning now offers a validated forced restore from the preserved rollback source. The single transaction replaces the complete supported preference set, upserts tracked profiles, touches no game/statistic rows, and reloads only after success. A physical Android corruption test found and verified the missing-mirror preference correction. See `docs/migration/GATE_1_ROLLBACK_RECOVERY.md` and `docs/runbooks/LOCAL_PERSISTENCE_ROLLBACK.md`.
- Android persistence acceptance (APP-001–023, APP-072–085): the current debug APK was installed on a Pixel 10 Pro XL running Android 17/API 37. Native logs prove schema version 1 execution, idempotent import, authoritative reads, connection release, read-only invalid-row recovery, and a successful visible rollback action followed by an error-free relaunch. Temporary test artifacts were removed and no database payload was exported. See `docs/migration/GATE_1_ANDROID_PERSISTENCE_ACCEPTANCE.md`.
- iOS persistence acceptance (APP-001–023, APP-072–085): the signed debug app was installed over the existing app on an iPad Pro running iPadOS 27.2.1. Native console evidence proves unchanged-marker handling, authoritative profile/preference reads, and close/release after each operation; the relaunched process remained live. Mutation/corruption and recovery-file acceptance remain. See `docs/migration/GATE_1_IOS_PERSISTENCE_ACCEPTANCE.md`.
- Physical retention acceptance: Android deleted only the expired completed fixture and retained both the active and recent completed fixtures. Its original database was restored byte-for-byte. iPadOS denied the fixture launch while locked; its original database was restored byte-for-byte. Interactive reset/import and iOS mutation acceptance await unlocked devices. See `docs/migration/GATE_1_PHYSICAL_RETENTION_ACCEPTANCE.md`.
- Gate 2 AWS foundation tooling: the read-only Boto3 validator supersedes but does not modify the legacy deployer. Live account/region/DNS/AZ/AMI/instance-offering/CIDR/status checks pass and find no managed resources. A separate guarded, idempotent provisioner now defines the exact network, compute, retained storage, ECR, S3, DNS, and least-privilege node IAM boundary. Apply requires an exact account-and-cost acknowledgement, repeats read-only guardrails before mutation, installs no K3s/workloads, and has no destroy command. Eleven infrastructure tests pass. The current fixed-cost floor is approximately $63.86/month plus variable usage. The provisioner has not been executed and no resource or cost exists. See `docs/migration/GATE_2_AWS_FOUNDATION_PREVIEW.md` and `docs/migration/GATE_2_AWS_MUTATION_PLAN.md`.
- Gate 2 K3s foundation tooling: a separately guarded SSM bootstrap pins the verified stable `v1.37.3+k3s1` ARM64 release, verifies its checksum, mounts only the exact retained EBS volume, enables secret encryption, retains approved packaged components, and disables only local-storage/cloud-controller. Restricted namespaces, retained static PostgreSQL/Traefik volumes, default-deny network policies, and persistent Route 53 DNS-01 HTTPS configuration are locally defined. Sixteen infrastructure tests, syntax checks, local plan generation, and YAML parsing pass. Nothing has been remotely executed. See `docs/migration/GATE_2_K3S_FOUNDATION_PLAN.md`.
- Gate 2 workload packaging: independent PostgreSQL, migration, and API charts are locally verified. PostgreSQL 16.16 is official-image digest pinned and resource/connection bounded; the API image contains separate API/migration binaries; migrations use an advisory lock and fail Helm rendering without backup acknowledgement; Kubernetes disables backward-compatible API startup migration. The ARM64 image builds and both binaries run against disposable local PostgreSQL. All charts lint/render with Helm 4.3.3, and 21 infrastructure tests pass. No Secret value, worker placeholder, image push, remote deployment, or cost was created. See `docs/migration/GATE_2_WORKLOAD_PACKAGING.md`.
- Gate 2 runtime Secrets and database roles: guarded standard SecureString initialization preserves existing values, while names-only SSM Run Command lets the node retrieve and materialize four encrypted K3s Secrets without returning values. PostgreSQL owner/migration access is separated from a non-owner API role, with idempotent existing/default privileges. Post-provision validation now excludes only the exact expected managed VPC from overlap checks. All 28 infrastructure tests, shell syntax, plan paths, Helm rendering, and disposable PostgreSQL role/permission checks pass. No parameter, Secret, resource, deployment, device action, or cost was created. See `docs/migration/GATE_2_RUNTIME_SECRETS_AND_DATABASE_ROLES.md`.
- Gate 2 backup/restore tooling: a guarded host systemd timer streams daily 2 AM Mountain PostgreSQL dumps from K3s, redacts role passwords, verifies SHA-256, uploads through the hop-limit-1-compatible instance role, and relies on an enforced seven-day S3 lifecycle. Account-and-backup-specific restore creates a fresh backup, verifies the requested one, stops the API, and restores in one transaction while leaving service stopped for validation. All 33 infrastructure tests, shell/plan checks, and a disposable destructive restore rehearsal pass. No AWS call, timer, object, deployment, resource, device action, or cost was created. See `docs/migration/GATE_2_BACKUP_AND_RESTORE.md`.
- Gate 2 durable outbox worker: PostgreSQL now has a durable, indexed, notifying outbox with leased `SKIP LOCKED` claims, bounded retries, terminal failure, and durable completion. A real worker uses four pooled connections plus one listener, five-minute notification fallback, its own least-privilege role/Secret, and an independent digest-only chart. All Go tests/vet, 34 infrastructure tests, five-chart Helm lint, ARM64 packaging, and a disposable one-attempt delivery integration test pass. Push providers/producers are explicitly not implemented. No push, publish, AWS action, deployment, resource, device action, or cost occurred. See `docs/migration/GATE_2_DURABLE_OUTBOX_WORKER.md`.
- Gate 2 release/deployment tooling: clean committed revisions can be published as immutable ARM64 API/worker digests under exact authorization; the node can refresh short-lived ECR pull Secrets through its instance role; and the guarded SSM deployer enforces PostgreSQL readiness, verified backup, migration/role ordering, atomic application rollout, and public health before the worker. All 43 infrastructure tests, five-chart Helm lint, shell checks, and local plan rendering pass. The current embedded command is 10,309 bytes under its 20,000-byte ceiling. No AWS API call, image push, remote command, deployment, resource, device action, or cost occurred. See `docs/migration/GATE_2_RELEASE_AND_DEPLOYMENT_TOOLING.md`.
- Gate 3 client navigation foundation: the shared portrait shell now exposes Matches, Friends, Trophies, and Settings; the home ongoing-match card opens a dedicated route; and new Matches/Friends screens use truthful signed-out states without requesting or fabricating online data. Existing game routes and the `/leaderboard` compatibility route remain unchanged. All 99 TypeScript tests, lint, and the 16-route production build pass. AWS execution remains explicitly paused. See `docs/migration/GATE_3_CLIENT_NAVIGATION_FOUNDATION.md`.
- Gate 3 online client mock: privacy-minimal account/friend/match types now back the new screens. Production and default development builds remain unavailable; an explicit non-production-only flag enables visibly labeled, request-free fixtures and is ignored by production. All 102 TypeScript tests, lint, and the 16-route build pass. No token, provider assertion, PII, credential storage, or live endpoint exists. See `docs/migration/GATE_3_ONLINE_CLIENT_MOCK.md`.
- Gate 3 native credential storage: exact-pinned `@aparajita/capacitor-secure-storage` 7.1.6 now provides a fail-closed native-only repository for a strict versioned refresh credential. iCloud sync is disabled, iOS uses this-device-only keychain access, access tokens remain outside persistence, browser fallback is never invoked, and corruption is reported without silent deletion. All 108 TypeScript tests, lint, the 16-route build, both Capacitor syncs, Android debug build, CocoaPods installation, and unsigned iOS simulator build pass. No credential, provider integration, API request, device install, AWS action, deployment, resource, or cost exists. See `docs/migration/GATE_3_NATIVE_CREDENTIAL_STORAGE.md`.
- Gate 3 session/auth contract: matching TypeScript and Go types now define versioned provider assertion exchange, refresh, revocation, recent reauth, privacy-minimal account/session responses, approved lifetimes, and stable errors. A token-free client state machine rejects invalid transitions and maps in-progress states honestly. All 117 TypeScript tests, lint, the 16-route build, Go formatting, and full Go tests pass. No handler, schema, provider verification, request, credential, native/device, AWS, deployment, resource, or cost changed. See `docs/architecture/IDENTITY_AND_SESSIONS.md` and `docs/migration/GATE_3_SESSION_AND_AUTH_CONTRACT.md`.
- Gate 3 settings information architecture: existing Settings controls are grouped into focused shared collapsible panels for local players, posting profile, sound/music, accessibility/appearance, and storage/recovery. Server status remains directly visible and Local players opens by default. All behavior and persistence contracts are unchanged. All 117 TypeScript tests, lint, and the 16-route production build pass. See `docs/migration/GATE_3_SETTINGS_INFORMATION_ARCHITECTURE.md`.
- Gate 3 game-library information architecture: the existing registry is presented in separate Play now, Playable previews, and Coming later sections. Names, descriptions, symbols, availability, order, routes, game behavior, and persistence remain unchanged. All 117 TypeScript tests, lint, and the 16-route production build pass. See `docs/migration/GATE_3_GAME_LIBRARY_INFORMATION_ARCHITECTURE.md`.
- Gate 3 signed-out empty states: Matches and Friends no longer present empty online collections when the online platform is unavailable. The signed-out explanation remains honest, while the explicit development mock still renders online sections. All 117 TypeScript tests, lint, and the 16-route production build pass. See `docs/migration/GATE_3_SIGNED_OUT_EMPTY_STATES.md`.
- Gate 3 active local-player indicator: the game library identifies the current local player, distinguishes temporary Guest use, exposes existing recovery status, and links to Settings for changes. It reads the existing profile context without mutating identity or persistence. All 117 TypeScript tests, lint, and the 16-route production build pass. See `docs/migration/GATE_3_ACTIVE_LOCAL_PLAYER_INDICATOR.md`.
- Gate 3 light-mode surfaces: the existing system-light theme now covers every translucent zinc background and border variant currently used by the client, preventing dark cards and overlays from leaking into light mode. Dark mode, custom game colors, accessibility preferences, and behavior remain unchanged. All 117 TypeScript tests, lint, and the 16-route production build pass. See `docs/migration/GATE_3_LIGHT_MODE_SURFACES.md`.
- Gate 3 native back navigation: exact-pinned official `@capacitor/app` 7.1.2 now gives Android a deterministic Back policy: nested routes use history, deep links without history return Home, and only Home exits. The visible shell Back control follows the same history-or-Home rule. The dependency added no audit finding; the project remains at 0 critical, 1 pre-existing high, and 2 pre-existing moderate development-tool findings. All 120 TypeScript tests, lint, the 16-route build, native syncs, Android debug build, CocoaPods install, and unsigned iOS simulator build pass. Physical Android acceptance remains. See `docs/migration/GATE_3_NATIVE_BACK_NAVIGATION.md`.
- Gate 3 offline game guides: the game library opens a bundled searchable reference initially covering Word Slide, Investment Tinesty, and Busted. Run Down and Frustration were added after their local engines became playable; Transport remains deferred until gameplay is integrated. Existing in-game instructions and every rule, route, availability value, and persistence contract remain unchanged. Guide search/inventory tests pass. See `docs/migration/GATE_3_OFFLINE_GAME_GUIDES.md`.
- Gate 3 navigation accessibility: the shared shell now provides a safe-area-aware keyboard skip link, player-facing document titles, and polite assistive route announcements. Historical paths remain unchanged while Busted, Investment Tinesty, and Word Slide modes use their current names. All 127 TypeScript tests, lint, and the 17-route production build pass. Physical screen-reader and external-keyboard acceptance remains. See `docs/migration/GATE_3_NAVIGATION_ACCESSIBILITY.md`.
- Gate 3 shared local game sessions and Run Down: a versioned game-save envelope now upserts validated state into native SQLite with an isolated browser mock. Run Down is a playable local preview with 104-tile conservation, private setup/pass-around, computer turns, core special/stage rules, standings, and per-local-player resume. Corrupt or incompatible saves remain untouched and cannot be overwritten. All 143 TypeScript tests, lint, and the 18-route production build pass. See `docs/migration/GATE_3_SHARED_LOCAL_GAME_SESSIONS_AND_RUN_DOWN.md`.
- Gate 3 Frustration local engine: a deterministic 108-tile engine and portrait pass-around preview implement all nine stages, stage-specific wild rules, manual meld construction, individual/team play, scoring, rounds, strict victory, and shared SQLite/browser resume. The unresolved deterministic stalemate rule remains explicitly unimplemented. All 159 TypeScript tests, lint, and the 19-route production build pass. See `docs/migration/GATE_3_FRUSTRATION_LOCAL_ENGINE.md`.
- Gate 3 session-hook/simulation hardening: Run Down and Frustration now use one shared validated session hook. Run Down persists explicit computer difficulty and has a repeatable seeded simulator; 900 games across 100 seeds, all player counts, and all difficulties completed with zero failures (99 average, 175 maximum actions). All 161 TypeScript tests, lint, and the 19-route production build pass. See `docs/migration/GATE_3_GAME_SESSION_HOOK_AND_RUN_DOWN_SIMULATION.md`.
- Gate 3 Busted shared session: Busted now saves and resumes through the same profile-scoped validated SQLite/browser session boundary as Run Down and Frustration. Its strict persistence validator rejects incompatible or corrupt state without overwriting it, and replacement/leave actions protect active games. The previous browser save remains untouched and is not imported under the approved current-game-data retirement policy. All 162 TypeScript tests, lint, and the 19-route production build pass. See `docs/migration/GATE_3_BUSTED_SHARED_SESSION.md`.
- Gate 3 Investment Tinesty shared session: Investment Tinesty now saves per local profile through the shared validated SQLite/browser repository. Strict validation covers identity, coordinates, hand uniqueness, board/dynasty references, stock conservation, turn phases, merger summaries, and results; invalid saves remain untouched and read-only. The historical global browser save remains untouched and is not imported. All 163 TypeScript tests, lint, and the 19-route production build pass. See `docs/migration/GATE_3_INVESTMENT_TINESTY_SHARED_SESSION.md`.
- Gate 3 Frustration computer play: setup now separates total and human players, with remaining seats using deterministic computer opponents. A shared stage solver covers all nine stages, while computer turns place stages, choose useful draws, extend/create melds, and discard through normal engine commands. Seeded campaigns enforce tile conservation and strict state validity while preserving the unresolved stalemate boundary. All 166 TypeScript tests, lint, and the 19-route production build pass. See `docs/migration/GATE_3_FRUSTRATION_COMPUTER_PLAY.md`.
- Gate 3 Transport setup domain: added validated launch configuration, exact integer-cent rounding, strict 20 × 20 map metadata, deterministic unique starting-village order, and reversed first-round order. Replaced the player-facing counter proof with an honest setup preview; match start remains disabled until approved map content exists. The test command now includes game-module tests. All 171 TypeScript tests, lint, and the 19-route production build pass. See `docs/migration/GATE_3_TRANSPORT_SETUP_DOMAIN.md`.
- Gate 3 Transport cross-engine configuration: independent native TypeScript and Go implementations now validate the same setup contract and exact integer-cent multiplication. One shared golden JSON fixture enforces serialization, density, feature-flag, and round-cap parity without WebAssembly. All 172 TypeScript tests and the complete Go suite pass. See `docs/migration/GATE_3_TRANSPORT_CROSS_ENGINE_CONFIG.md`.
- Gate 3 unified game-library status: the library now separates playable previews from Transport's setup-only foundation and shows profile-scoped Resume badges using one metadata-only shared-save query. Save summaries exclude private state and preserve read-only recovery behavior. All 174 TypeScript tests, lint, and the 19-route production build pass. See `docs/migration/GATE_3_UNIFIED_GAME_LIBRARY_STATUS.md`.
- Gate 3 Busted engine simulation: computer carry/reveal/keep/bank/bust decisions now execute in the deterministic engine rather than React. Exact-target overage can no longer stall a computer, and 900 seeded games across every length and 2/4/8 players complete with zero failures. The native save-summary query now selects metadata only. All 176 TypeScript tests and lint pass. See `docs/migration/GATE_3_BUSTED_ENGINE_SIMULATION.md`.
- Gate 3 Busted carry-over roll guard: accepted carry-over points cannot be banked until the continuing player makes a new roll. The deterministic engine, computer policy, UI, strict save boundary, in-app guide, and rulebook share version `high-roller-draft-3`. All 227 TypeScript tests, lint, the 19-route production build, native sync, Android debug build/install/launch, and signed iOS build/install pass; the iPad was locked for automatic launch. See `docs/migration/GATE_3_BUSTED_CARRY_ROLL_GUARD.md`.
- Gate 3 Run Down extra computer actions: computer resets and clears now receive a fresh AI action gate even when the player and turn number intentionally remain unchanged. Automatic delay and **Play now** both continue, while duplicate timer/tap advancement remains blocked. All 228 TypeScript tests, lint, the 19-route production build, native sync, Android debug build/install/launch, and signed iOS build/install/launch pass. See `docs/migration/GATE_3_RUN_DOWN_EXTRA_AI_ACTIONS.md`.
- Gate 3 unified local setup and Transport boundary: Investment Tinesty, Busted, Run Down, and Frustration share one accessible offline seat selector. Transport serialized setup state now strictly validates identity, order, inventory, villages, events, and phase consistency; map and route blockers remain explicit. All 177 TypeScript tests, lint, and the 19-route production build pass. See `docs/migration/GATE_3_LOCAL_SETUP_AND_TRANSPORT_BOUNDARY.md`.
- Gate 3 Transport turn/inventory/RNG foundation: topology-independent local turns rotate and reset approved action budgets through committed events, with route-tile overflow enforced at submission. Buying/selling route tiles enforces price, cash, bank, hand, independent caps, and event-replayed conservation. Domain-separated setup/resource/card/map/AI streams have TypeScript/Go golden parity. All 182 TypeScript tests, focused lint, the 19-route build, and complete Go suite pass. See `docs/migration/GATE_3_TRANSPORT_TURN_AND_RANDOM_STREAMS.md`.
- Gate 3 shared local result surface: Run Down and Frustration use one accessible, portrait-safe round/game result shell while retaining game-specific standings and actions. The 182-test engine suite remains verified, focused component lint passes, and the 19-route build passes. See `docs/migration/GATE_3_SHARED_LOCAL_RESULTS.md`.
- Gate 3 Transport resource layer: persisted pre-selection resources use an isolated stream and approved 30/30/15/25 thresholds, water is always food, and port metadata must match orthogonal water adjacency. TypeScript/Go share threshold fixtures. All 183 TypeScript tests, focused lint, the 19-route build, and focused Go tests pass. See `docs/migration/GATE_3_TRANSPORT_RESOURCE_LAYER.md`.
- Gate 3 Investment engine simulation: all computer decisions now execute in the deterministic engine, and a seeded runner reaches final settlement without UI timers. A 300-game 2/3/4-player campaign completed with zero failures. All 185 TypeScript tests, focused lint, and the 19-route build pass. See `docs/migration/GATE_3_INVESTMENT_ENGINE_SIMULATION.md`.
- Gate 3 Transport first route loop: `transport-local-3` adds legal highlighted road placement from each starting village, orthogonal extension and automatic town completion, ordinary-cell branch prevention, explicit choice when a cell touches multiple unfinished routes, three free plus three paid placement accounting, tile/cash/event replay conservation, local turn controls, shared generated player identities, collapsible gameplay information, and profile-scoped save/resume. Candidate maps remain unapproved content; intentional atomic merge, bridge, mode, economy, AI, scoring, and endgame layers remain deferred. All 252 TypeScript tests, full lint, the 19-route production build, and complete Go suite pass. See `docs/migration/GATE_3_TRANSPORT_FIRST_ROUTE_LOOP.md`.
- Gate 3 Transport route merge and draft undo: `transport-local-4` adds explicit intentional joining of two eligible unfinished roads, oldest-route identity survival, absorbed lineage, operational completion between distinct towns, strict merged-event replay, and latest-placement draft undo with exact tile/fee/route restoration. The portrait board now renders connected road geometry. All 254 TypeScript tests, full lint, the 19-route production build, and complete Go suite pass. No device, deployment, AWS, or dependency action occurred. See `docs/migration/GATE_3_TRANSPORT_ROUTE_MERGE_AND_DRAFT_UNDO.md`.
- Gate 3 Transport shared guide: the searchable offline Rules library now includes Transport's actual local playtest—setup, reversed first-round order, road construction, merge choice, tile trading, undo boundary, save behavior, and explicit deferred features—without presenting candidate maps or unfinished layers as launch-ready. Guide inventory and search coverage pass.
- Gate 3 Transport atomic river bridges: `transport-local-5` builds declared one- and two-cell river spans as explicit all-or-nothing actions with route-tile, construction-placement, fictional-cash, and preset material requirements; strict replay verifies topology and conservation, and layered draft undo restores bridge or later approach work exactly. Cyan portrait highlights, candidate markers, blocked-requirement feedback, and confirmation explain the transaction. Transport now uses the shared multi-human handoff, save-aware leave confirmation, and player-facing event history. Setup/save/resume and library Back navigation pass focused Playwright acceptance in portrait phone and tablet. See `docs/migration/GATE_3_TRANSPORT_ATOMIC_RIVER_BRIDGES.md`.
- Gate 3 Transport candidate reachability: a physical land/declared-bridge/port-shipping audit exposed the Coast & Islands candidates' missing mainland harbor. Candidate version `candidate-2026-12-12.2` adds a harbor opening beside Saltwick; every town on all 12 candidates is now physically reachable. Candidate status and final owner review remain unchanged.
- Gate 3 Transport bounded material bank: `transport-local-6` adds exact $250/unit purchases, a combined 24-unit per-turn buy limit, current-storage enforcement, derived storage of 24 plus 12 per operational owned route, unlimited voluntary $125/unit sales, strict event replay, compact controls, and readable history for Merchant/Dynasty. TypeScript and Go share one golden cost fixture. It funds resource-mode bridges without implementing blocked production, rewards, overflow, or recurring economy. All 261 TypeScript tests and the complete Go suite pass. See `docs/migration/GATE_3_TRANSPORT_MATERIAL_BANK.md`.
- Gate 3 Transport competitor crossing and fixed resources: `transport-local-7` implements an atomic perpendicular competitor crossing from two eligible open route ends, exact costs by preset, independent over/under networks, oldest-route lineage, strict replay, portrait interaction, and full draft undo. Land resources use exact deterministic 30/30/15/25 quotas with TypeScript/Go fixture parity. All 276 TypeScript tests and the complete Go suite pass. See `docs/migration/GATE_3_TRANSPORT_COMPETITOR_CROSSINGS_AND_FIXED_RESOURCES.md`.
- Gate 3 Transport milestones and ordinary economy: `transport-local-8` adds a permanent destination-only town milestone ledger, finite-bank tile rewards, exact draft undo, road revenue, per-cell maintenance, Merchant/Dynasty endpoint terrain production, food conversion, and deterministic overflow sale. Strict replay recomputes every automatic turn event. All 278 TypeScript tests and the complete Go suite pass. See `docs/migration/GATE_3_TRANSPORT_MILESTONES_AND_ORDINARY_ECONOMY.md`.
- Gate 3 Transport progressive rail conversion: `transport-local-9` persists per-cell rail modes for operational routes, converts bridge spans atomically, enforces six exact per-turn development moves and preset costs, retains road economics until the complete path is rail, applies the approved full-rail multipliers/maintenance, and supports exact latest-action undo and strict replay. All 283 TypeScript tests, complete Go tests/vet, lint, the 19-route build, and the focused portrait phone/tablet Merchant flow pass. See `docs/migration/GATE_3_TRANSPORT_PROGRESSIVE_RAIL_CONVERSION.md`.
- Gate 3 Transport portrait acceptance: candidate start/leave/Matches/resume and the complete two-human Merchant village-selection/material-purchase flow pass against the production export on both portrait phone and tablet. The test scopes town selection to the map, preventing the shared Back control from being mistaken for a town. The complete cross-game production-export suite passes all 38 phone/tablet scenarios. No device or deployment action occurred.
- Gate 3 Transport route ledger: collapsed Game details now reports every visible route in player-facing language with its owner, named endpoints, operational/unfinished status, road-tile count, and joined lineage. The Merchant portrait flow verifies material purchase, a real road placement, and the resulting route summary on both phone and tablet. No economy value or hidden state was added.
- Gate 3 web test performance: the web workspace now declares its existing ES-module contract explicitly. The adjacent 261-test benchmark remained green without per-file module warnings and fell from 9.755 to 3.713 seconds on the same warm devcontainer; the current 263-test suite also passes. This changes no dependency or runtime contract. See `docs/migration/GATE_3_WEB_ESM_TEST_PERFORMANCE.md`.
- All decisions: approved/superseded as documented; implementation status unverified until audit.
Maintain per-decision states Approved / In progress / Implemented / Verified / Blocked / Deferred / Superseded, with file/test references and date. Do not infer implementation from planning.

Next Gate 1 physical recovery-file/reset and iOS commit/corruption acceptance is deferred until unlocked devices are convenient and does not block local roadmap work. Gate 2 local tooling is complete through guarded release/deployment orchestration; creating billable infrastructure or running any remote path still requires separate explicit authorization and a fresh price/status preview. Authentication implementation is paused while other local app changes proceed; its next security-sensitive slice remains server session storage/rotation/revocation plus client orchestration, with provider enrollment/native SDKs as separate decisions. Store submission must execute `docs/runbooks/APP_STORE_ENCRYPTION_COMPLIANCE.md`. Current-version game data remains excluded. No AWS call occurred in the latest slice; no resource, deployment, or cost was created.
- Gate 3 shared local result completion: Busted and Investment Tinesty now join Run Down and Frustration on the common accessible, portrait-safe result surface. Busted shows final standings; Investment retains its existing celebration and complete settlement detail. All 228 TypeScript tests, lint, and the 19-route production build pass. See `docs/migration/GATE_3_SHARED_LOCAL_RESULTS_COMPLETION.md`.
- Gate 3 shared local leave interaction: Investment Tinesty, Busted, Run Down, and Frustration use one tested leave/resume confirmation contract, including save-failure warnings and protected Run Down setup. All 229 TypeScript tests, lint, and the 19-route production build pass. See `docs/migration/GATE_3_SHARED_LOCAL_LEAVE_INTERACTION.md`.
- Gate 3 privacy-safe local match progress: Matches shows engine-authored turn/round/mode progress from a bounded sidecar metadata row and continues listing saves without reading private game state. Existing saves remain compatible. All 230 TypeScript tests, lint, and the 19-route production build pass; native acceptance remains. See `docs/migration/GATE_3_PRIVACY_SAFE_MATCH_PROGRESS.md`.
- Gate 3 Busted per-seat AI: every offline computer seat selects and persists a unique approved opponent plus independent Beginner/Intermediate/Expert risk policy. Strict state validation and the rulebook advance to `high-roller-draft-4`; older preview saves remain preserved and fail closed. All 232 TypeScript tests, lint, the 19-route build, and 900 seeded simulations pass. See `docs/migration/GATE_3_BUSTED_PER_SEAT_AI.md`.
- Gate 3 Investment Tinesty per-seat AI: every offline computer seat selects and persists a unique approved opponent plus an independent Beginner/Intermediate/Expert share-purchase policy. Shared badges show identity, difficulty, and personality without revealing private tiles. Strict validation and the rulebook advance to `investment-dynasty-draft-19`; older preview saves remain preserved and fail closed. All 234 TypeScript tests, lint, the 19-route build, and 300 seeded simulations pass. See `docs/migration/GATE_3_INVESTMENT_PER_SEAT_AI.md`.
- Gate 3 four-game AI evaluation: the rotated-seat evaluator now covers Run Down, Frustration, Busted, and Investment Tinesty with wins, place, and appropriate game-score metrics. The repeatable 25-seed run provides 75 games per engine. It exposed and corrected inverted Busted risk behavior; Busted advances to `high-roller-draft-5`, with clear Beginner separation and competitive Intermediate/Expert results. All 234 TypeScript tests, lint, and the 19-route build pass. See `docs/migration/GATE_3_FOUR_GAME_AI_EVALUATION.md`.
- Gate 3 shared AI presentation completion: all four playable local games honor 1×/2×/4×/instant computer speed and provide race-safe **Play now** controls. Busted and Investment Tinesty retain visible game state while stable micro-action keys prevent timer/tap double advancement through rolls, purchases, and mergers. All 235 TypeScript tests, lint, and the 19-route build pass. See `docs/migration/GATE_3_SHARED_AI_PRESENTATION_COMPLETION.md`.
- Gate 3 Transport performance/balance/native checkpoint: repeated route validation inside the trusted infrastructure projection was removed without weakening the public validation boundary. The exact dense simulation fell from 204,433 ms to 77,242 ms with identical results; the complete 12-map smoke fell from the historical 566,417 ms to 329,157 ms. A fixed-map 55-game representative audit passed and separates expert play without changing balance values. All 381 TypeScript tests, lint, the 19-route build, native sync, Android build/install/launch, and signed iOS build pass; iPad installation remains blocked by an Apple device-service tunnel timeout. The shared evaluator now covers all five multiplayer engines; cross-game opponent personality depth and original portrait/avatar artwork remain. See `docs/migration/GATE_3_TRANSPORT_PERFORMANCE_BALANCE_AND_NATIVE_UPDATE.md`.
- Gate 3 cross-game AI personality checkpoint: all twelve stable opponents now share unique bounded risk, pace, planning, conservation, opportunism, and deterministic-preference profiles. Run Down, Frustration, Busted, Investment Tinesty, and Transport Tinesty express those profiles through game-specific legal policies independently from difficulty. A new fixed-cohort, rotated-seat personality evaluator covers all five engines and requires equal samples plus varied outcomes. All 384 TypeScript tests, lint, and the 19-route production build pass. Original portrait/avatar artwork and larger release-calibration samples remain. See `docs/architecture/AI_OPPONENTS.md` and `docs/migration/GATE_3_CROSS_GAME_AI_PERSONALITIES.md`.
