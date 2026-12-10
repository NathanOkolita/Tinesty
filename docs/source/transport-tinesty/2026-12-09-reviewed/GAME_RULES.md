# Core gameplay rules

## 1. Match settings and setup
A match contains 2–4 players on a 20 × 20 board. Choose a predefined map or random map, one of three fixed complexity presets, either victory condition, a maximum round limit and (online) turn duration. Map metadata determines town count, bank and default round limit. Local/private economic tiers are freely selectable. Online settings and eligibility are in MULTIPLAYER.md.

| Density | Towns | Initial bank | Default cap |
|---|---:|---:|---:|
| Sparse | 10 | 90 | 15 rounds |
| Moderate (default) | 16 | 120 | 25 rounds |
| Dense | 24 | 150 | 40 rounds |

Round options: 15, 25, 40, 60, or Unlimited (natural endgame only). Decision 181 permits fully configurable ranked settings; earlier ranked exclusions of 60/Unlimited are superseded. Target 20–30 rounds for a typical game, subject to cap and playtesting.

Each player begins with $10,000 at standard scale, five generic route tiles separate from the bank, no materials, no action cards, and 24 material storage units in resource-enabled modes. Two DC construction allowances per player. Each player selects a unique neutral village in randomized order; inspect then confirm permanently. The first gameplay round uses the reverse selection order, fixed thereafter. Resources are randomized before selections. No initial town income until an operational route exists. Starting village counts as one town for that player's score. Online selection timeout cancels the entire match; local selection untimed.

| Feature | Pioneer | Merchant | Dynasty |
|---|---|---|---|
| Routes, bridges, cash, towns, DCs, rail conversion | Yes | Yes | Yes |
| Terrain income, materials, material storage and trade | No | Yes | Yes |
| Protection, hostile takeovers, action cards | No | Yes | Yes |
| Advanced road/rail/shipping tiers and DC tiers | No | No | Yes |

Pioneer default for new players. Default victory: connected towns in Pioneer, gross wealth in Merchant/Dynasty. Remember creator preferences separately for local and online; joining someone else's match does not change them. No module toggles or mid-match complexity change.

## 2. Turn allowances
At turn availability, automatically collect route and facility revenue and resource production, deduct maintenance, and process applicable timed effects. Resolve pending hostile actions before regular moves, with income collected first. Review/resolve resource overflow as needed. Players choose order of ordinary actions, subject to prerequisites and available assets.

**One primary action** per turn:
- Construction: up to 3 free placements, pay $500 per additional placement, maximum 6 (normal placement allowance). Removing infrastructure uses one placement per occupied tile; direct reposition of unfinished tile uses two. Bridge rules in INFRASTRUCTURE.md.
- Draw one random action card (Merchant/Dynasty only, hand cap 3).
- Initiate one ordinary whole-route takeover (Merchant/Dynasty only, once per match).
- Construct one DC, or remove/schedule removal of one DC.

**Independent allowances:**
- Up to 6 combined development moves (protection or upgrades; each ordinary tile step one move; terminal upgrade three, hub upgrade six).
- Buy up to 3 generic route tiles and independently sell up to 3 per turn, respecting bank and hand cap; no resale after endgame trigger.
- In Merchant/Dynasty buy up to 24 material units; unlimited voluntary material sales. Up to three active public trade offers; trade acceptance does not consume allowances.
- Play up to one eligible regular action card. Reactive Legal Protection is an exception. Card-granted actions are independent of the normal primary and development allowances as specified in ACTION_CARDS.md.
- Passing/using fewer than maximum actions is permitted. Unused allowances expire.

Ordinary draft actions can be undone before submission; costs, revenue and asset previews update. Revealing cards, publishing offers, accepted trades and initiating hostile actions require irreversible commitment. Turn confirmation required. See MULTIPLAYER.md for timer rules and transaction boundaries; OPEN-04 covers reconciliation of rollback versus irreversible actions.

## 3. Tile inventory and towns
Generic tiles have no transportation type until placed. Purchase $500; sell to bank $250. Hand cap 24; starting 5. No player-to-player tile trades. Connection rewards exceeding hand capacity or bank supply stay in bank/are not owed; cash always awarded. Dismantling may temporarily exceed 24, but hand must be <=24 at submission. No purchases at/above cap; normal placement/resale limits still apply.

| Operational connections | Stage | Town value | Shared base production multiplier | First-time reward |
|---:|---|---:|---:|---|
| 0 | Village | $0 | 0 | None |
| 1 | Village | $2,500 | 1 | $2,500 + 1 tile |
| 2 | Town | $5,000 | 2 | $5,000 + 2 tiles |
| 3 | City | $7,500 | 3 | $7,500 + 3 tiles |
| 4 | Metropolis | $10,000 | 4 | $10,000 + 4 tiles |

Town stage is based on completed physical connections (max four, N/E/S/W); shrinks on removal. Unfinished connections do not count. Award destination only; both endpoints grow. Merging two owned unfinished routes is legal if no junction is created; choose highest eligible endpoint bonus, never both. Each town development milestone can award a bonus at most once globally; no repeated reward through removal, rebuilding or acquisition. Track permanent history separately from current town size. OPEN-03 addresses whether an unawarded origin milestone remains claimable later and exact simultaneous completion ordering. Rewards paid from finite bank; no substitute cash for missing tiles, no deferred entitlement.

## 4. Network and scoring
All initial construction originates at selected village, then from owned connected towns, valid route ends or DCs. Established completed networks disconnected from starting village remain operational and expandable, and their towns count. Isolated incomplete segments remain owned but cannot expand until reconnected. Shared access must be direct, not inherited through another player's shared agreements. See INFRASTRUCTURE.md.

Victory conditions:
- Network: count unique towns served by player's operational owned and directly shared networks, plus starting village; each once. Shared towns equal direct towns for initial playtesting (Decision 35). Decision 57 supersedes earlier requirement that all scored towns remain connected to origin.
- Wealth: cash + current asset values (ECONOMY.md). Negative cash reduces score; no player elimination for debt.
- Exact ties share victory; no secondary tiebreaker.

## 5. Endgame
Natural trigger: global tile bank empty AND every town has at least one operational connection -> finish current round for equal scheduled turns. If bank empty but towns remain unconnected, any active player may initiate irreversible 10-round countdown. Each other active player can second once, reducing remaining countdown by 2 rounds (floor at final-round boundary). No extra unanimous acceleration; inactive/departed players do not vote. AI votes strategically. If all towns connect with bank empty during countdown, trigger final round. Once either endgame trigger occurs, no tile resale to bank; cannot reverse trigger. Predetermined maximum round limit ends game if earlier. No mutual early termination before bank exhaustion (except match cancellation/departure rules). OPEN-06 defines exact round boundary and pending actions when deadline shortens.

Final round: attacks allowed only when defender still has a regular turn left, except departed players who cannot respond (OPEN-06). No extra defensive turns. Resolve pending hostile actions; cancel all outstanding trades and release reserved assets; execute all scheduled DC removals even if notice unexpired, recalculate connectivity/storage and resolve overflow; no extra income or maintenance collection. Score final state. No post-final-turn trading. Departed players cannot win; when only one active online player remains, immediate unofficial victory and invalidated progression. See MULTIPLAYER.md.
