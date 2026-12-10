# Action cards — Merchant and Dynasty only

Fixed deck: 45 cards, 22 variants, independent of map/player count. Random draw consumes entire primary action; max one draw per turn, hand cap 3. Cannot play until beginning of next own turn (including reactive defense). No trade, purchase, resale, voluntary discard or return to deck. Played cards permanently retired, no reshuffle. Each normal turn may play one eligible card, with reactive Legal Protection exception. No monetary value. Private hand identities, public hand sizes, remaining deck count and played history; deck composition not directly shown. Draw is irreversible. Separate seeded randomness stream. Cards not enabled in Pioneer.

| Card | Variant | Copies |
|---|---|---:|
| Rapid Construction | 6 placements | 4 |
| Major Construction | 9 placements | 4 |
| Railway Conversion | Whole completed land route | 2 |
| Construction Subsidy | 1 turn | 2 |
| Construction Subsidy | 2 turns | 2 |
| Construction Subsidy | 3 turns | 2 |
| Route Security | 6 unprotected grid cells | 4 |
| Route Security | 9 unprotected grid cells | 4 |
| Production Boom | 1 collection | 2 |
| Production Boom | 2 collections | 2 |
| Production Boom | 3 collections | 2 |
| Hostile Takeover | Up to 9 grid cells | 2 |
| Corporate Takeover | Up to 9 grid cells or one DC | 1 |
| Lawyer: Production Restriction | 1 collection | 1 |
| Lawyer: Production Restriction | 2 collections | 1 |
| Lawyer: Production Restriction | 3 collections | 1 |
| Lawyer: Cease and Desist | 1 turn | 1 |
| Lawyer: Cease and Desist | 2 turns | 1 |
| Lawyer: Cease and Desist | 3 turns | 1 |
| Lawyer: Legal Protection | 1 round | 2 |
| Lawyer: Legal Protection | 2 rounds | 2 |
| Lawyer: Legal Protection | 3 rounds | 2 |
| **Total** | **22 variants** | **45** |

## Effects
**Rapid/Major Construction:** independent allowance up to 6/9 placements; must complete at least one operational route during use; previous construction does not count. Remaining placements may be used freely on other valid routes including unfinished ones; no carryover. Normal inventory, costs, materials, bridge/terrain restrictions apply. Normal primary action remains available. Max normal+card placement allowance 12/15, subject to weighted bridge placements. OPEN-07 clarifies fees and commitment boundaries.

**Railway Conversion:** free conversion of any completed land route, unlimited length, including partially converted/upgraded routes and bridges; preserve level and protection. Converts all remaining road cells to rail at corresponding tier; no cash, materials, development moves. Operational benefits activate at lowest common rail level. Standard asset valuation credited, no refund for free investment.

**Construction Subsidy:** halve qualifying cash expense immediately, lasting current and subsequent own turns for specified duration. Applies to water, bridges, direct rail construction, conversions, infrastructure upgrades, DC build/upgrades. Does NOT discount protection, extra placement fees, generic tile purchases, material purchases, acquisition costs. Materials unchanged. Multiplicative stacking: two active discounts pay 25%, three pay 12.5% of normal cash. Actual expenditure recorded for refunds.

**Route Security:** protect all remaining unprotected cells of a completed route, within 6/9 grid cell limit; preprotected cells do not count. Must yield fully protected route, no cash/materials/development moves. Bridges atomic. Full standard asset value, no refund for free protection.

**Production Boom:** double terrain production (wood, stone, iron, food cash) across operational routes including owner capacity bonuses, beginning next collection after play. Ordinary route/DC revenue unaffected. Multiple active booms multiply (2×,4×,8×); track individual expiry.

**Hostile Takeover:** acquire whole completed connected route ≤9 physical cells, completely or partially unprotected; valid foothold. **Corporate Takeover:** same, also overrides full protection, or acquire single DC if owns completed direct route into facility. Both free, no compensation, no normal primary/ordinary takeover allowance consumed. Pending defender response, asset lock, three-round immunity, ownership rules per INFRASTRUCTURE.md. Cannot target player who has finished final regular turn. Prior immunity honored.

**Production Restriction:** target opponent; pending until next defensive opportunity. Reduce all terrain production by 50%, including food, starting collection after resolution (income-first rule). Ordinary route/DC revenue, connection bonuses, maintenance unchanged. Stack multiplicatively; counteract booms multiplicatively. Round resource output to nearest whole, half up.

**Cease and Desist:** target opponent; pending until next defensive opportunity. Blocks new route construction, repositioning and bridges for specified target turns starting resolution turn. Existing economic activity, trading, buying tiles, drawing cards, defense and upgrading existing infrastructure allowed. OPEN-10: scope for removal, DC construction, card-granted construction and ordinary takeovers; do not silently extend approved prohibition.

**Legal Protection:** proactive or reactive if eligible, immediate, 1/2/3 rounds. Blocks ALL pending hostile actions and new hostile actions during duration, including ordinary acquisitions, takeover cards and hostile lawyer cards. Does not reverse resolved actions/effects. Reactive use no primary or regular card allowance. Both attacking and defense cards consumed; ordinary blocked acquisition cash returned but allowance spent. Pending actions reviewed before regular actions, after income at availability. No automatic use on skipped turns. Legal Protection and Cease and Desist extend duration rather than multiply magnitude. OPEN-10 defines exact extension/round semantics and whether multiple defense plays can occur in one turn.

## Timing and visibility
Own-turn timed effects count appropriate turns or resource collections (not wall time); opponent restrictions count target's turns/collections; immunity in complete game rounds. Passive skipped turns still advance durations and production. All effects visible publicly once played; no leak of hidden cards or private resources in activity log. See GAME_RULES.md and MULTIPLAYER.md for final-round constraints and timer rollback. Deck invariant: initial 45 = undrawn + held + retired, including departed-player retired cards. No card identity revealed through previews or retries.
