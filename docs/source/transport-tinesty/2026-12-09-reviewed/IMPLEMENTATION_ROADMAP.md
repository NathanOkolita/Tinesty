# Implementation roadmap and acceptance criteria

Phase boundaries approved (Decision 110). Tasks below are proposed engineering decomposition, not evidence of implementation. Inspect repository first, adapt to its conventions. Do not silently resolve OPEN items; ask product owner before affected feature ships. Implement and test incrementally, preserve shared engine. All currency fictional/non-redeemable.

## Phase 1 — Complete core and local play
| Task | Dependencies | Acceptance criteria |
|---|---|---|
| P1.01 Repository inspection / integration plan | None | Identify existing Tinesty modules, languages, shared services, local persistence, test tooling; propose compatible package boundaries; no unrelated rewrites. |
| P1.02 Config/schema and domain engine | P1.01 | All approved constants centrally validated; integer cents; deterministic actions, independent RNG streams, preset flags; tests for invalid config. |
| P1.03 Map library | P1.02 | Author 12 versioned 20×20 maps, fixed geography/themed towns, validation and random resource layer; only launch size exposed. |
| P1.04 Setup, turn state and inventory | P1.02–03 | Unique confirmed starting villages, reverse order, five tiles, bank and cap, independent action limits, local untimed; immutable committed actions. |
| P1.05 Route graph and construction | P1.04 | Legal orthogonal routes, merges/parallel paths, town/DC branching, bridge atomicity, ports and independent networks; invalid actions rejected. |
| P1.06 Town rewards/economy | P1.05 | Approved value/revenue/maintenance formulas, permanent one-time bonuses, storage/production/premium market and correct scaling/rounding. |
| P1.07 Development, recovery, asset value | P1.05–06 | Conversion/tiers/protection, operational bottleneck, 50% actual recovery vs standard value, 24 hand cap and temporary overflow. |
| P1.08 Facilities/shared access | P1.06–07 | DC limits/tiers, branch and shared economics, independent ownership, storage, decommissioning and supporting tile protection. |
| P1.09 Acquisitions and cards | P1.07–08 | Exact 45 deck, next-turn eligibility, all effects, defensive resolution, whole route transfers, asset locks, card secrecy, no Pioneer hostile/cards. |
| P1.10 Trading and endgame | P1.06–09 | Local public escrow offers, own-turn accept, bank/cap/countdown endgame, final settlement and ties. |
| P1.11 Persistence and profiles | P1.02 onward | Snapshot+history, local autosave/manual exit/resume, no reroll/rollback, profile/guest stats, validation/recovery. |
| P1.12 Board and interaction UI | P1.03–11 | Flat responsive board, automatic orientation, overlays, hybrid actions, draft/confirmation, privacy screens, log and results. |
| P1.13 Tutorials/audio/accessibility | P1.12 | Optional 3 scenario tutorials, searchable rulebook, licensed/original assets, controls, reduced motion, no gated modes. |
| P1.14 Core acceptance | All above | All 3 presets playable locally, 12 maps selectable, all core rule tests pass; unresolved blocking items resolved or explicitly deferred; no online economy dependency. |

## Phase 2 — AI and balancing
| Task | Dependencies | Acceptance criteria |
|---|---|---|
| P2.01 AI evaluation/search | Phase 1 | Legal shared-engine decisions, 5 personalities, 3 difficulty levels, seeded variation and no private data access. |
| P2.02 AI UI and replacement | P2.01 | Named unique selectable characters, visible profiles, fixed-speed skippable animations, random unused Intermediate replacement after local resignation, stats. |
| P2.03 Simulation runner | P2.01 | Headless seeded matrix runs, no visual dependencies, configurable baseline, detect invariants/stalls. |
| P2.04 Reporting/benchmarking | P2.03 | Markdown/JSON/CSV with seeds/config/versions and metrics; performance targets measured. |
| P2.05 Manual balancing gate | P2.04 | Resolve exploits/rule violations; investigate stalled matches, review 20–30 round and natural-ending targets, adjust configs with documented approval. |

## Phase 3 — Online multiplayer
| Task | Dependencies | Acceptance criteria |
|---|---|---|
| P3.01 Server engine adapter | Phase 2 | Same rules, authenticated participant permissions, redacted views, atomic/idempotent persistence and concurrent command validation. |
| P3.02 Lobby/friends/setup | P3.01 | Host settings, invitations/acceptance/reacceptance, 2–4 players, selection timeout cancellation, no late joins. |
| P3.03 Turn scheduler/drafts | P3.01–02 | Two equal timers + grace, server deadlines, availability income, defense first, reconnect, timeout rollback semantics and reminders. |
| P3.04 Trading/hostile concurrency | P3.03 | First valid acceptance/target lock, public offers, offline defense, escrow, no duplicate assets, private data redaction. |
| P3.05 Departure/endgame | P3.03–04 | Five missed turns permanent, resignation/abandonment passive assets, one remaining unofficial win, no competitive eligibility. |
| P3.06 Online UI/history/rematch | P3.02–05 | Friend-first, notification settings, activity log, result eligibility, configurable rematches; integration tests and recovery pass. |

## Phase 4 — Competitive progression
| Task | Dependencies | Acceptance criteria |
|---|---|---|
| P4.01 Fictional wealth ledger | Phase 3 | Seven tiers, standard free, isolated fictional contributions, winner-only positive profit, nonwinner loss limited to contribution, refunds on invalidation, no real-world purchase/redemption; idempotent settlement. |
| P4.02 Ratings and eligibility | P4.01 | Placement Elo K32, start1000, spread300, 2–4, separate preset/victory ratings, ties; ranked friends and open matching. |
| P4.03 Leaderboards and safeguards | P4.01–02 | Approved metrics/filters, 3:1 trade rule, no gifts, suspicious activity flags, concurrent caps, invalidated matches excluded. |
| P4.04 Release gate | All above | End-to-end settlement and concurrency tests, no leaderboard exploits, documented release notes and operational recovery. |

## Open decision register (not approved defaults)
This is a targeted list of implementation-sensitive ambiguities found during consolidation, not a request to restart the design questionnaire. Resolve only when relevant; preserve approved rules. 

| ID | Issue | Clarification needed |
|---|---|---|
| OPEN-01 | Route identity/topology | DC at junction splits logical graph but original route remains one asset/revenue unit; define path identity after merging, severing/rebuilding and converting branch modes. Can an unfinished path from a town terminate at an existing DC to establish shared access despite rule new routes terminate at towns? Confirm exact entry direction when multiple automatic neighbors qualify; DC-on-competitor placement connectivity. |
| OPEN-02 | Shared/branch economics | Define original endpoints when DC outlives original route; qualifying remaining branches and revenue formula. Specify direct shared route/branch revenue interaction (avoid counting same 50% twice), shared material base vs branch full three-town collection, and alternate-turn schedule across ownership changes. Confirm physical town growth doesn't count virtual shared access. |
| OPEN-03 | Reward ledger | Destination-only bonus but both endpoints grow: are never-awarded origin milestones forfeited or claimable after later shrink/reconnect? Define simultaneous completion and tied merge endpoint ordering. No duplicate milestone rewards under any solution. |
| OPEN-04 | Draft vs irreversible actions | User originally said all moves revert on timeout; subsequent established rules preserve irreversible actions. Define transaction boundary when draw/trade/attack depends on draft spending or income, how to rebase after online trade acceptance, and how to avoid rerolls/partial exploitation. Clarify when draft resource overflow resolved and whether temporary hand excess can be corrected before submission deadline. |
| OPEN-05 | Resource generation/storage | Exact independent probability vs randomized fixed quota; out-of-board and adjacent town tiles produce none or another rule. Determine overflow when escrow alone exceeds reduced storage (cannot both protect escrow and enforce cap). Define balanced fallback algorithm and manual retention after out-of-turn loss/final scoring without additional interaction. |
| OPEN-06 | Endgame boundary | Exact meaning of ten full rounds, countdown shortening mid-round, final-round detection when some defenders already acted, pending attacks when cap/countdown changes, bank returns from departure after trigger, no active players remaining. Ensure equal regular turns except explicit immediate unofficial ending. |
| OPEN-07 | Bridge/card construction details | Direct rail bridge surcharge/materials vs river/competitor bridge base price; whether approach cells included in atomic crossing or separately placed; exact card placement fees (normal construction costs apply but independent allowance); refund/recharge when repositioning water/bridge/advanced tile. Clarify upgrade/protection of unfinished routes if needed. |
| OPEN-08 | Asset price basis | Standard value for discounted or historically repriced assets under immediate config updates; historical actual costs retained for refunds, free-card standard value approved. Confirm basis treatment of material purchase premiums and route asset recalculation after update. |
| OPEN-09 | Hostile action lifecycle | Exact response expiration on skipped turn and departure; existing active Legal Protection/immunity when player departs; foothold or other route state changes while target locked; treatment of pending attacks/trades at resignation. No extra defense turns at end. |
| OPEN-10 | Card timing | Precise full-round expiry and additive duration for Legal Protection/Cease and Desist, how ongoing effect durations interact with passive rounds, scope of cease-and-desist for DC construction/removal, regular acquisitions and construction cards; no involuntary discard of unusable cards. |
| OPEN-11 | Phase 1 local resignation | AI replacement only Phase 2; decide whether Phase 1 local resignation unavailable or interim passive treatment. |
| OPEN-12 | Online progression & matchmaking | Winner negative match profit settlement, concurrent contribution reservation/refund point and caps, no real money; exact Elo rounding and concurrent match ordering; widening search within 300 hard spread; ranked configurable cap/unlimited (latest decision 181 allows any); suspicious activity flag policy; public trade event vs opt-in push. |
| OPEN-13 | Information privacy | Public gross wealth may indirectly reveal private inventory totals; public result/stat breakdown and logs must not disclose private live counts or hidden cards. Decide postgame private info reveal policy. |
| OPEN-14 | Save-schema migration | **Partially resolved by Decisions 242–243:** matches pin immutable rules/config/map versions, and currency rounds to nearest cent with exact half-cent ties away from zero. Define storage-schema migration and long-term retention/loading of pinned rule and map versions without changing gameplay. Preserve committed transactions/actual expenditure. |
| OPEN-15 | Content and defaults | Final map names/layouts, AI names/avatars/biographies, music/assets/tutorial scenarios, first-time default map/player count not explicitly approved. Author proposals and validate before release. |

## Deferred
30×30/40×40 boards and 6/8 players, extra maps/AI characters, map editor, admin editor, additional analytics UI/replays, continuous vehicle animation. Vehicle/cargo simulation not required. No real-world prizes or currency conversion. No repository modifications made by this documentation task.
