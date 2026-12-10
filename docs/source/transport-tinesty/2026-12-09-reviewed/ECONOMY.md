# Economy and configuration (standard 1× scale)

All monetary amounts are fictional game currency. Use integer cents, exact rational multipliers, whole resources. Multiply all monetary values by match economic scale; physical quantities unchanged. Prices below are approved initial parameters; do not rebalance without evidence and approval. All prices subject to centralized configuration.

## 1. Revenue and maintenance
Town value V = 2500 × count of completed physical connections (0–4). For an ordinary completed town-to-town route with operational transportation type t and level l:

- Base route revenue R0 = 0.10 × (V(A)+V(B)).
- Actual route revenue R = R0 × revenue multiplier(t,l).
- Maintenance = number of operational owned physical tiles × operational maintenance rate. A tile is charged once, not once per access/path. Incomplete infrastructure generates no revenue, materials or maintenance.
- Net cash income = route revenue + facility bonus + direct shared access revenue + food cash − maintenance (no recurring facility maintenance).
- Branch DC→town base revenue = 0.10 × [V(destination) + average(V(original endpoint A), V(original endpoint B))]. Apply branch operational multiplier and its own maintenance. Original route remains independently paid. OPEN-02 defines branch economics if original route no longer exists.
- Distribution center owner receives additional 100%, 200%, or 300% of qualifying underlying route revenue R at facility levels 1/2/3 respectively, on every completed route passing through that facility, regardless of ownership. Base R remains with route owner. Each route counted once per facility; no bonus-on-bonus. One DC per route. Facility level does not constrain route capacity.
- Direct shared user receives 50% of underlying route revenue before facility bonus and terrain resources every other turn; facility bonus is not shared. Shared benefits do not convey ownership; shared user's own branch remains an owned asset. See OPEN-02 for potential double-counting and alternate-turn details.

| Type / level | Revenue multiplier | Resource multiplier | Maintenance per grid tile / turn |
|---|---:|---:|---:|
| Road | 1 | 1 | $25 |
| Highway (Dynasty) | 1.5 | 2 | $37.50 |
| Superhighway (Dynasty) | 2 | 3 | $50 |
| Minor shipping | 1.5 | 2 | $50 |
| Commercial shipping (Dynasty) | 2.25 | 3 | $75 |
| Major shipping (Dynasty) | 3 | 4 | $100 |
| Single-track railway | 2 | 3 | $75 |
| Double-track railway (Dynasty) | 3 | 4 | $112.50 |
| Multi-track railway (Dynasty) | 4 | 5 | $150 |

Operational level is lowest common development level across complete route. A mixed trucking/rail conversion remains trucking until all tiles converted. Revenue, production and maintenance increase together only when entire route qualifies. Bridges use ordinary operating maintenance rates. Negative cash permitted; no bankruptcy; cannot undertake cash-requiring actions without sufficient available cash. Free construction, sales, trades and cards remain available subject to other requirements.

Example: 6-tile road connecting towns with one and two connections: R=750; maintenance=150; net $600. Fully converted single rail: R=1500; maintenance=450; net $1050. If same player owns a basic DC on the railway, additional $1500 before any other qualifying branches or sharing. Town values themselves are not player assets.

## 2. Materials (Merchant/Dynasty only)
Wood, stone, iron are stored materials. Food converts directly to cash at $125/unit and never occupies storage. Pioneer has no terrain income or materials. All eight adjacent terrain positions (including diagonals) generate one unit per actual resource-producing tile; board edge and town neighbors need explicit handling (OPEN-05). Underlying terrain remains unchanged when infrastructure is placed. Land target distribution wood 30%, stone 30%, iron 15%, food 25%; water food. No clustering.

For a town with base vector B and c operational connections: base production pool = B × c. Player with p completed connections receives B × p (proportional share). Each owned connection grants private bonus B × (m−1), with m the operational resource multiplier above; other players' base production unchanged. Completed ordinary routes collect both endpoint contributions. For each DC→town branch, collect full base vectors of both original-route endpoint towns plus destination, then multiply by branch capacity; direct shared access alternates collection turns and cannot inherit another player's private bonus. OPEN-02 specifies unresolved shared production allocation details. Food is treated consistently as terrain production for cards. Timed Production Boom doubles terrain production; restrictions halve; stack multiplicatively. Resource multipliers are integer; fractional results caused by card effects round nearest, halves up (Decision 62). Cash rounding detailed in ARCHITECTURE.md.

## 3. Bank and storage
| Item | Amount |
|---|---:|
| Generic tile buy / sell | $500 / $250 |
| Extra placement (4th–6th) | $500 each |
| Material buy | $250/unit, max 24 combined per turn |
| Voluntary material sell | $125/unit, unlimited per turn |
| Automatic overflow sale | $62.50/unit |
| Food conversion | $125/unit |

Materials are mandatory alongside cash for specified construction/development in resource modes. Cannot substitute cash directly for missing required materials; bank may sell materials at premium subject to storage/turn limits. Public trades may supply materials. No tile/card trades. In Pioneer material requirements are omitted.

Storage cap = 24 + 12×completed owned routes + 24×basic DCs + 48×terminals + 72×hubs (count each facility at current tier only). Shared routes and unfinished routes do not add storage; DC storage survives disconnection while facility exists. Manual retention selection default; optional priority order; balanced fallback when absent/expired. Excess sold at half standard sale value, including capacity loss after takeover or demolition. Reserved resources occupy storage and are protected from overflow (OPEN-05 when reservations alone exceed new capacity). Reject purchases/trades exceeding storage, except production overflow handled above.

## 4. Construction and development prices
| Action | Generic tiles | Cash | Materials (Merchant/Dynasty) | Allowance |
|---|---:|---:|---|---|
| Place road | 1 | 0 | none | 1 placement |
| Place railway | 1 | 500 | 2 stone + 2 iron | 1 placement |
| Place shipping | 1 | 500 | 2 wood + 2 iron | 1 placement |
| River bridge, per water tile (1–2 span) | 1 | 500 | 2 stone + 2 iron | 2 placements |
| Bridge over competitor land route | 2 | 500 | 2 stone + 2 iron | 2 placements |
| Road → rail (same level) | 0 | 500 | 2 stone + 2 iron | 1 development |
| Road level upgrade | 0 | 500 | 4 stone | 1 development |
| Rail level upgrade | 0 | 500 | 2 stone + 2 iron | 1 development |
| Shipping level upgrade | 0 | 500 | 2 wood + 2 iron | 1 development |
| Protect tile | 0 | 500 | none | 1 development |
| Basic DC | 0 | 2000 | 4 each wood/stone/iron | primary |
| Terminal upgrade | 0 | 4000 | 8 each | 3 development |
| Hub upgrade | 0 | 6000 | 12 each | 6 development |

Placement fees for fourth–sixth normal placements are additional to construction charges. Bridge upgrade/protection atomic by structure with per-occupied-tile costs. OPEN-07 covers whether direct railway bridges add the railway conversion surcharge and whether card-granted placements incur extra placement fees. Card discounts apply to qualifying cash expenses only.

## 5. Gross wealth, recoverability and takeover valuation
Standard asset basis = generic tiles invested × $500 + standard construction surcharges + standard upgrade costs + standard material quantities × $125 + standard protection investment. Facility basis includes construction plus all applicable upgrades and materials. Use normal standard development value even when obtained free by action card (Decision 72); actual expenditure ledger separate for recovery. OPEN-08: treatment of subsidized purchases and changes in ruleset prices in standard basis; recommended current configured standard price, but needs confirmation.

| Asset | Gross wealth multiplier / value |
|---|---|
| Cash (including reserved, not double counted) | face value, may be negative |
| Unused generic tiles | $500 each |
| Unfinished infrastructure | 50% standard basis |
| Completed infrastructure | 150% standard basis |
| DC, terminal, hub | 150% standard basis |
| Stored materials (including reserved) | $125 each |
| Action cards | 0 |

No future projected revenue in asset value. Current score and final score use same basis. Count each physical asset once. Ownership transfers retain standard upgrades; stripped protection no longer adds value. Ordinary takeover price = 4× targeted completed route's current asset value (DC excluded), locked at initiation, entire amount goes to prior owner. Premium not recoverable.

Recovery: all originally invested generic tiles returned in full. 50% of actual eligible cash and materials paid; floor each material type after aggregating the dismantled structure; cash precision two decimals. No refund for placement fees, maintenance, takeover premium or free card investments. Original paid investment ledger travels with infrastructure on takeover; removed protection investment not recoverable. Dismantling DC returns no construction allowance. See INFRASTRUCTURE.md.

Example standard six-road completed route: basis 3000, asset value 4500, ordinary takeover 18000. Six unfinished roads value 1500. A free full railway conversion in Merchant adds standard basis 6×(500+4×125)=6000 -> 13500 completed asset value; actual free conversion refund 0. A fully protected route cannot be ordinarily taken over regardless of its asset value.
