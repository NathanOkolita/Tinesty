# Multiplayer, trading and competitive progression

## Match categories and setup
Local pass-and-play: 2–4 on one device, untimed, no account/internet; transition privacy screen, auto/manual saves, persistent named/color local profiles and guests. Local statistics separate, all tiers freely selectable, no online ranking or career progress. Local human/AI combinations Phase 2. No LAN mode. Local trade actions only on own turn. Local resignation permanently replaced by random available named Intermediate AI in Phase 2, inherits all assets/effects, local records remain eligible and resigned player gets loss. Phase 1 fallback not yet decided (OPEN-11).

Online prioritizes friend invitations; host chooses map or random, preset, victory, round cap, timer, tier and player count. All categories allow these settings (Decision 181 supersedes older restrictions); no separate world type selector. Invited players review settings; acceptance is agreement; changes require renewed acceptance. Host starts with 2–4 accepted including host, cancel outstanding invitations, no auto-fill or late joins. On start lock participants/settings, randomize resources, village selection randomized then gameplay reverse order. Village confirmation must occur within configured single duration or cancel entire match, notify everyone, return contributions, no stats/rating/wealth. No automatic village selection.

| Category | Elo | Career progression | AI | Active match cap |
|---|---|---|---|---|
| Ranked | Yes | Yes | No | 5 |
| Casual | No | Yes if eligible | No | 10 |
| Private | No | No | Yes | Unlimited |

All presets fixed, no custom modules. Ranked friend matches allowed if skill spread ≤300 Elo at start, later rating changes do not invalidate. Open skill-based matchmaking considers preset, winning condition, tier and timer; rating search widens, but must respect hard eligibility until explicitly revised. No career wealth influence on skill rating. Private/local tiers freely selectable, no contribution. See OPEN-12 for ranked constraints with configurable cap and matchmaking range policy.

## Online turn lifecycle
Configured durations: 5 minutes, 1 hour, 12 hours, 24 hours default, 48 hours, 72 hours. Two independent equal windows: available→start (explicit Start Turn), then start→gameplay expiry, then 30 seconds submission only. Maximum elapsed 2×duration+30s. Viewing board does not start. Server authoritative absolute deadlines; no pause or extension on disconnect/app close. Preserve draft until expiry; reconnect within deadline. At availability automatically collect income/maintenance/production; before regular actions on starting turn resolve pending hostile actions (income first). Resource overflow manual default with priorities/fallback. Accept trades anytime even outside turn. During gameplay preview/undo ordinary moves; at expiry no more edits, review/submit within grace. No submission -> uncommitted moves revert; already committed irreversible actions and income retained; missed turn counter advances. Missed start similarly skips. Successful submission resets counter. OPEN-04 addresses atomic draft dependencies with irreversible actions and resource overflow.

Notifications: essential by default (turn available, approaching deadline, invitation, hostile target, completed game, shared DC removal, endgame initiated). Optional strategic/routine notifications (trade offers/acceptance, countdown shortened, opponent route/card, town changes); earlier requirement all public trade offers notified reconciled as in-app event for everyone, push opt-in (OPEN-12 if different). For <20 minute configured durations only initial turn notification; ≥20 min also notify at 10% remaining for each waiting and gameplay timer. Cancel upon relevant stage completion. Visual timer always. User preferences customizable. Full committed public activity log independent of notifications.

## Trading
Merchant/Dynasty only. Public offers exchange cash, wood, stone, iron; no tiles/cards/routes/DCs. At most 3 active offers per player. Offer creation/modification/withdrawal on own turn; persist across turns. Offered assets reserved immediately (cannot spend elsewhere); resource escrow still storage. Notify all others via public log; first valid acceptance settles atomically immediately. Online acceptance anytime; local own turn only. No turn allowance consumed for acceptance. Validate both sides' balances, storage, offer version and eligibility at settlement; no duplicate acceptance, no double-spending. Ranked/casual no one-sided gifts; larger side's standard market value ≤3× smaller side's value; standard resource value $125 scaled. Private unrestricted negotiation within asset/storage rules. Monitor repeated suspicious trades/arranged outcomes; detailed flags and review policy not defined. Unaccepted offers cancelled and reserved assets released before final scoring. OPEN-05 handles escrow exceeding capacity after acquisition/demolition.

## Absence and departure
Miss 1–4 consecutive turns: temporarily absent, may return, normal passive income/maintenance/resources and overflow fallback, advance card durations, no automatic strategy or defense, no immunity. Five consecutive missed turns = permanent abandonment. Voluntary resignation likewise permanent. No return or win. Infrastructure retained and operates passively with protection/upgrades; unused generic tiles return to bank, unplayed cards retired. No defensive response possible, normal acquisition restrictions apply and eligible attacks resolve immediately. Entire match invalid for online leaderboards, Elo and career progression; return original fictional contributions to ALL players; remaining players may continue unofficially. If one active player remains after departures, automatic unofficial victory, end immediately. Pending trades/attacks and bank returns after endgame need resolution (OPEN-06/09). Local differs as above.

## Career wealth (Phase 4, fictional only)
All currency earned only within gameplay; no cash value, cash prizes, real-money purchase or redemption. Standard tier free. Higher tier contribution is starting cash minus standard $10,000; reserve when joining/starting according to implementation (OPEN-12). Each active match independent, no unsettled profit transferable. Available career balance never negative. All monetary rules scale uniformly; fixed physical quantities.

| Starting cash | Scale | Contribution |
|---:|---:|---:|
| 10,000 | 1 | 0 |
| 25,000 | 2.5 | 15,000 |
| 50,000 | 5 | 40,000 |
| 100,000 | 10 | 90,000 |
| 250,000 | 25 | 240,000 |
| 500,000 | 50 | 490,000 |
| 1,000,000 | 100 | 990,000 |

Only winner(s) retain positive individual match profit = final gross wealth minus starting cash, and recover own contribution. Tied winners each get own full profit; do not divide. Starting five tiles complimentary, not deducted. Nonwinners forfeit only entrance contribution, no additional deductions, no profit credited. Standard nonwinner loses no career wealth. No transfer of losing contributions to winners specified. Prior all-player profit/loss settlement is superseded by Decision 165. OPEN-12: winner with negative match profit and concurrent reservations settlement semantics; do not deduct beyond agreed policy. Invalidated matches return all contributions/no progression. All progression and settlement idempotent, audit logged.

## Rankings and stats
Career wealth, victories, competitive rating, highest single-game profit, most towns connected; filter complexity and victory condition; record board and tier but no dedicated rankings. Elo separate per preset and victory condition, start 1000, K=32, normalized by opponent count, tied placement equal. Suggested exact implementation: pairwise expected score 1/(1+10^((opponent−self)/400)), actual 1/0.5/0 based on final rank; delta 32 × mean(actual−expected). Formula is implementation suggestion consistent with approved placement-based Elo; confirm rounding/concurrency (OPEN-12). Eligible ranked matches only, no effect from tier or casual/private/departed matches. Local history, wins/losses/draws, highest wealth/profit, town record and mode/AI breakdown stored separately. Rematch copies settings and invites prior players after host edits; new random resources/order, eligibility rechecked, no assets carried over. Ruleset updates apply active matches; release notes not mandatory in-game alerts.
