# AI opponents (Phase 2)

Five named fictional characters, names provisional, recognizable avatar and short biography with public strategic style and selected difficulty. Each character at most once per match, all immediately unlocked; select specific or random opponents. Each character independently configurable Beginner/Intermediate (default)/Advanced. Mix human and AI in local/private games only. No additional resources, hidden information, altered rules or artificial financial advantage. Difficulty affects sophistication and occasional imperfect choices, not economic rules.

| Character | Personality | Priorities | Starting village | Defensive priority |
|---|---|---|---|---|
| Henry Cross | Expansionist | New towns, network reach | Central, many nearby towns | Construction restrictions, coverage loss |
| Eleanor Steel | Industrialist | Iron/stone, rail, production, upgrades | Resource-rich regions | Materials and advanced infrastructure |
| Marcus Sterling | Commercialist | DCs, trading, profit | Commercial crossroads | Profitable routes and facilities |
| Victor Blackwood | Aggressor | Takeovers, protection, hostile cards | Competitive locations near rivals | Rival acquisitions and threats |
| Olivia Bennett | Balanced | Balanced financial and network growth | Overall potential | Overall impact |

Suggested biographies: Henry favors efficient regional links; Eleanor believes infrastructure quality drives long-term production; Marcus seeks mutually beneficial commercial connections; Victor focuses on competitive network control; Olivia evaluates tradeoffs across all strategies. Names, final biographies and visual assets not yet approved.

## Behavior
- Evaluate legal actions using same shared engine and player-visible information. Personality influences weights; adapt to selected winning condition and enabled mechanics, not switch personality midgame. Pioneer Aggressor must use peaceful competition (limited connections, efficient expansion) rather than unavailable attacks.
- Beginner prioritizes nearby routes and basic investments, occasional imperfect choices. Intermediate balances costs, upgrades and interaction. Advanced evaluates long-term network/economy, threats, cards and endgame.
- Controlled seeded variation among similarly scored actions, difficulty-dependent suboptimal moves. No privileged access to hidden cards/resources or seed streams. Save random state. AI path search for its own decisions allowed; never expose route recommendations to human UI.
- Choose starting village using personality, geography, resources, accessibility and opponents' visible starting selections. Confirm before start. 
- Active public trading: create, accept, modify, withdraw offers during legal opportunities; anticipate needs, respect storage/escrow/trade limits. No special negotiation/counteroffer mechanism.
- Evaluate pending hostile actions and legal defense strategically, using personality priorities, threat severity, remaining duration, and opportunity cost of cards. No automatic blanket use.
- Endgame vote strategically based on current standing, potential income/expansion, personality, difficulty and selected winning condition.
- AI replacement for resigned local human: random unused named character, fixed Intermediate, inherits all assets, effects, infrastructure and allowances; permanent human departure. Local records eligible; resigned human gets loss.

## Execution and presentation
Calculate intended turn, validate via shared engine, animate significant actions sequentially; skip button applies/view final state instantly, fixed playback speed. Respect reduced-motion setting. Headless simulations omit animations entirely. Public log records same committed actions as human turns. Advanced AI target under 10 seconds on representative device; benchmark not yet measured. AI algorithms/weights are implementation details, configured and tested, not yet designed or coded. Use explicit search bounds/fallback legal pass if time limit reached (recommended engineering behavior).
