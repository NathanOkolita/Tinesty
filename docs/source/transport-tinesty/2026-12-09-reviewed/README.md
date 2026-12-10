# Transport Tinesty — design and implementation handoff

**Status:** Design baseline, decisions 1–244 and preceding unnumbered discussion. P1.02a implementation has begun; see [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md). Decisions 242–244 were approved during repository architecture review and supersede the identified earlier conflicts. All money in this specification is fictional, non-redeemable game currency. No real-money entry fees, cash prizes, purchases of career wealth, or external transfers are part of this design.

## Vision
A competitive, turn-based, orthogonal tile strategy game within Tinesty. Players choose a neutral starting village, construct transportation routes between towns, collect profits and (in higher complexity modes) terrain resources, and invest in infrastructure. The two winning conditions are most unique connected towns or highest gross wealth. Keep the map and turn structure recognizable across all complexities.

## Initial scope
- 20 × 20 board; 2–4 players; 12 predefined maps with randomized resources.
- Pioneer (cash-only, non-hostile); Merchant (resources, trading, protection, acquisitions and cards); Dynasty (Merchant plus advanced infrastructure and facilities).
- Fixed presets; both winning conditions available in every preset. All unlocked immediately.
- Phase 1: shared engine and local offline pass-and-play, all three presets, map library and core UI. Phase 2: AI and balancing. Phase 3: online multiplayer. Phase 4: competitive progression.
- Future 30 × 30 and 40 × 40 boards are design possibilities only, not launch deliverables. No player map editor, detailed vehicle management or individual cargo simulation required.

## Documentation index
| File | Responsibility |
|---|---|
| [GAME_RULES.md](GAME_RULES.md) | Setup, turn allowances, towns, rewards, scoring and endgame |
| [ECONOMY.md](ECONOMY.md) | Prices, production, revenue, maintenance, storage and asset calculations |
| [INFRASTRUCTURE.md](INFRASTRUCTURE.md) | Routes, bridges, development, facilities, sharing and acquisitions |
| [ACTION_CARDS.md](ACTION_CARDS.md) | 45-card deck and effects |
| [MULTIPLAYER.md](MULTIPLAYER.md) | Local/online lifecycle, trading, timers, ratings and career wealth |
| [AI_OPPONENTS.md](AI_OPPONENTS.md) | Characters, difficulty, strategy and replacement |
| [MAPS.md](MAPS.md) | Map library and resource randomization |
| [UI_UX.md](UI_UX.md) | Interface, accessibility, tutorials and presentation |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Shared engine, state, persistence and technical constraints |
| [TESTING.md](TESTING.md) | Unit/integration tests, simulations and acceptance targets |
| [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) | Phases, tasks, acceptance criteria and open decision register |
| [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md) | Implemented milestones, verification evidence and remaining gates |
| [DECISION_HISTORY.md](DECISION_HISTORY.md) | Condensed chronological decision ledger |
| [AGENTS.md](AGENTS.md) | Instructions for Codex |

## Authority and status
The topical specifications consolidate the latest approved decisions; later decisions supersede earlier ones. The decision ledger is historical and is not a second ruleset. Numerical values are approved initial balancing parameters, not empirical results. Explicitly marked OPEN items are not approved rules; resolve them before implementing affected behavior. Technical suggestions may be adapted to the existing repository. No repository was inspected or modified, no actual map layouts or assets were generated, and no simulations were run as part of this handoff.

## Getting started
Extract the directory into a suitable documentation location in the existing Tinesty repository (for example `docs/transport-tinesty/`). Ask Codex to read README, AGENTS, the roadmap and the specifications, inspect existing conventions, and report the Phase 1 implementation plan and blockers. Do not replace a repository-level AGENTS.md blindly. Start with the shared engine and invariant tests, not with online progression.
