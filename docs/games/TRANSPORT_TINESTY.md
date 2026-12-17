# Transport Tinesty controlling decisions

Status: current owner-approved rules that supersede unresolved portions of the
recovered Transport source under `docs/source/transport-tinesty/`.

## Route identity and topology — approved 2026-12-12

- Every route has a permanent identity and records its origin, destination,
  owner, transportation mode, and lineage.
- Town-to-DC and DC-to-town describe the same unordered endpoint relationship;
  construction direction does not matter. DC-to-DC routes remain prohibited.
- When two unfinished routes owned by the same player join, the older route
  identity survives. The absorbed identity remains in its history.
- When a route is severed, the original identity stays with the component that
  contains its original origin. Other components become owned child fragments.
  A disconnected fragment is unfinished, nonoperational, and valued at 50%
  until reconnected. Reconnection restores the original route relationship and
  must not create duplicate revenue routes.
- Every branch leaving a DC has a child route identity with its own destination.
  The original route remains one asset and is not duplicated merely because
  the physical network branches.
- If a placement could connect through multiple neighbors, the player must
  explicitly choose the intended connection. The engine must not silently
  create a merger or branch.
- Road and rail modes may meet or branch only at a town or DC. Progressive rail
  conversion may temporarily leave one route partly road and partly rail, but
  an ordinary tile cannot act as a mixed-mode junction.
- A DC placed over another player's infrastructure does not transfer ownership
  of that infrastructure. Sharing remains an explicit authorized relationship.

These decisions resolve Transport OPEN-01 for the local route engine.

## Launch-map authoring — approved 2026-12-12

Author 12 original, fictional, versioned 20 x 20 candidate maps for owner
review. Use four geography families—Inland Plains, River Valley, Mountain Pass,
and Coast and Islands—with sparse, moderate, and dense variants of each.

- Sparse maps contain 10 towns, moderate maps 16, and dense maps 24.
- Terrain, towns, ports, and legal bridge spans are fixed map content.
- Town names are fictional and permanent.
- Every town must be reachable under the approved construction rules.
- The resource layer remains randomized independently for each match.
- The proposed first-game default is two players on a moderate River Valley
  map.

On 2026-12-13 the owner approved the twelve versioned candidate layouts and
names as the Phase 1 map set: Meadowreach, Broadacre, Grand Prairie, Willow
Run, Twin Rivers, River Crown, High Trail, Stone Divide, Summit Web, Saltwind,
Blue Harbor, and Island Crown. The first-game default is two players using the
Pioneer preset, Connected Towns victory, and moderate-density Twin Rivers.
Later map balance changes require a new immutable map version.

Transport reuses Tinesty's twelve shared named computer opponents and the
Beginner, Intermediate, and Expert difficulty system. Their existing
personalities are their Transport strategy profiles; separate biographies are
launch polish rather than a Phase 1 engine requirement. Phase 1 reuses only
existing original or cleared Tinesty audio, avatar, and effect assets. The
approved optional tutorial sequence is Pioneer routes/bridges/distribution
centers, Merchant resources/trading/cards/protection, and Dynasty development
levels/advanced facilities. Tutorials remain replayable from Rules.

## Bridge construction — approved 2026-12-12

- Bridge approach cells are separate normal route-tile placements.
- The bridge structure is one atomic construction action: it either succeeds
  completely or makes no state change.
- A direct rail bridge pays the normal bridge requirements plus the applicable
  rail-conversion cost.
- Card-granted bridge or route construction pays normal construction costs
  unless that card explicitly waives them.
- Removing or repositioning a bridge returns its physical route tiles but does
  not refund fictional cash or materials already spent.
- Rapid Construction and Major Construction use a separate card-placement
  allowance. Card placements do not consume the normal construction primary
  action and do not pay the ordinary fourth-through-sixth placement surcharge.
  They still pay every mode, terrain, bridge, crossing, cash, and material cost
  that is not explicitly waived by the card. One atomic structure must fit
  wholly within the remaining card allowance; card and normal allowances may
  not be combined to fund one atomic structure.
- Playing a construction card is irreversible. At least one route must become
  operational using placements made from that card allowance; construction
  completed earlier in the turn does not count. The turn cannot be submitted
  until that requirement is met. Unused placements are forfeited at turn end,
  and the normal primary action remains available.
- Direct repositioning is available only for unfinished infrastructure. It is
  one atomic remove-and-place action using two normal construction placements,
  preserves the route and physical-tile identity, and may not create a merger,
  branch, or invalid endpoint. The removed structure receives no fictional
  cash or material refund; the destination pays its complete normal mode,
  terrain, and crossing costs. A declared bridge repositions only as one whole
  bridge span to another legal whole span and pays the new bridge costs.

These decisions resolve Transport OPEN-07, including card placement fees and
the direct-reposition transaction boundary. Unfinished infrastructure cannot
currently be developed or protected, so repositioning does not transfer either
kind of investment.

## Economy, rewards, valuation, and endgame — approved 2026-12-12

- Resource layers use deterministic randomized fixed quotas over land cells:
  30% wood, 30% stone, 15% iron, and 25% food. Water remains food. Board-edge
  positions and adjacent town cells contribute no substitute resource.
- When storage shrinks, excess non-reserved materials sell automatically at
  half standard sale value. Apply the player's saved retention priority; when
  absent, reduce the largest inventory first with stable material ordering.
  Escrow remains protected even if it alone exceeds capacity, but the player
  may not acquire more material until capacity again permits it. Final scoring
  resolves overflow automatically without new player interaction.
- Only the destination awards a connection milestone. An unawarded origin
  milestone is permanently forfeited, and shrinking or reconnecting cannot
  revive it. Keep a permanent per-town milestone ledger. One action awards the
  highest eligible destination milestone only; an explicit destination breaks
  a tie, otherwise stable town-ID order does.
- A distribution center retains the original route endpoints recorded by the
  permanent route identity even if the physical route is later severed. Direct
  shared access pays the approved 50% underlying-route revenue once; a branch
  remains its owner's separate asset and does not duplicate that shared
  payment. Shared resource turns use a persisted per-access counter, survive
  ownership changes without an extra collection, and do not increase physical
  town development.
- A new distribution center may be built only on an operational town-to-town
  supporting route. An operational DC-to-town branch remains a valid route but
  cannot recursively support another center; this keeps the center's original
  two-town revenue and shared-access basis unambiguous.
- Endgame countdowns use complete table rotations after the triggering round.
  Reductions apply only at round boundaries, never remove an already scheduled
  final turn, and cannot reduce the game below one complete remaining round.
  A natural trigger during a countdown finishes the current round. Pending
  hostile actions resolve only if the defender still has a regular turn;
  otherwise cancel them and release reserved assets. Later bank returns do not
  reverse the trigger. Zero active players cancels without a winner; one active
  player follows the existing unofficial-victory rule.
- Standard asset value uses prices from the immutable configuration pinned to
  the match. Materials use the standard $125 value regardless of a purchase
  premium. Actual expenditure remains a separate refund/recovery ledger, and
  free or discounted assets retain full configured standard value.
- A construction draft is reversible until commitment. Random draws, completed
  bank trades, accepted offers, and hostile actions are immediate irreversible
  checkpoints. Phase 1 local play offers save/resume but no resignation until
  AI replacement exists.

These decisions resolve Transport OPEN-03, OPEN-05, OPEN-06, OPEN-08, and
OPEN-11 for their stated scopes. They also resolve the listed OPEN-02 shared-
route/DC economic cases, including the town-to-town supporting-route boundary,
and establish the local OPEN-04 transaction boundary.

## Current local implementation boundary — 2026-12-13

The current rules version is `transport-local-31`. Its foundation implements the first road-construction loop:
starting-village origin, legal orthogonal extension, automatic town completion,
ordinary-cell branch prevention, three free plus three paid placements, generic
tile inventory, turn rotation, strict committed-event replay, and local
save/resume. It also implements intentional atomic joining of two eligible
unfinished routes: the player explicitly selects the merge, the oldest route
identity survives, the absorbed identity remains in lineage, and the joined
route becomes operational between legal endpoints. A join is not offered when
the combined path would branch through an ordinary cell or would create an
invalid distribution-center-to-distribution-center route. Local computer
players use the same validated join command for road, rail, and shipping. The latest road
placement also accounts for a newly reached destination endpoint before it is
offered, preventing a completion beside the origin from creating a three-way
ordinary cell. The latest road
placement in the current construction draft can be undone before a later
inventory action or turn commitment, restoring its route tile, paid-placement
fee, and any absorbed route. This is an implementation-status statement, not a
new rule.

Declared one- and two-water-cell river spans can now be built atomically from a
normal land approach. Each water cell consumes one route tile, two construction
placements, and $500 fictional cash. Pioneer omits materials; resource presets
also require two stone and two iron per water cell and correctly remain blocked
until those materials exist. Merchant and Dynasty players may buy wood, stone,
or iron from the bank for $250 per unit, up to 24 purchased units per turn and
within current storage, and may sell held materials for $125 per unit. This
bounded bank action unlocks resource-mode bridge play without implementing
production or recurring economy. Current storage begins at 24 and increases by
12 for each operational owned route. The complete bridge can be undone as the
latest construction draft. Competitor-infrastructure crossings are now
playable. A player may connect two open ends of their unfinished land routes
across one straight, perpendicular competitor land route. The action is atomic,
keeps the two owners' networks independent, consumes two route tiles, two
construction placements, and $500 fictional cash, and in resource presets also
consumes two stone and two iron. The oldest connecting route identity survives,
and the complete crossing remains part of the reversible construction draft
until commitment. A coordinated TypeScript/Go physical-infrastructure projection separates
permanent logical route identity from board layers and also provides the future
progressive road-to-rail substrate. See
`docs/architecture/TRANSPORT_ENGINE.md`.

Land resources now use the approved randomized fixed quota: 30 percent wood,
30 percent stone, 15 percent iron, and 25 percent food. Largest-remainder
rounding produces an exact deterministic count for the available land cells,
then the resource random stream shuffles that fixed bag across the map. Water
cells retain food and are not counted in the land quota.

Destination town milestones now use a permanent replay-validated ledger. A new
operational route awards only its destination's highest newly eligible
connection milestone. Cash is always awarded; bonus route tiles are limited by
the finite bank. Undoing the still-draft construction removes the corresponding
reward and ledger entry exactly. At each turn's availability, completed owned
roads earn 10 percent of their endpoint town values and pay $25 maintenance per
physical tile. Merchant and Dynasty also produce the eight-cell terrain vectors
around both endpoints; adjacent towns and board edges provide no substitute,
food converts to fictional cash at $125 per unit, and storage overflow is sold
automatically at $62.50 per unit using stable largest-inventory reduction.

Completed owned roads may now be converted progressively to rail. Each land
cell costs $500 and one development move; Merchant and Dynasty also spend two
stone and two iron per cell. A declared bridge span converts atomically and
charges per occupied cell. A player has six development moves per turn. A
partly converted route retains road revenue, production, and maintenance; only
a route whose complete physical path is rail receives double route revenue,
triple resource production, and $75-per-cell maintenance. Per-cell mode records,
costs, allowances, events, turn reset, draft undo, board appearance, and strict
replay are persisted and validated. Conversion is currently limited to
operational routes so later unfinished-route joins cannot orphan mode records.

Port-to-port shipping is now playable as an independent water-only route mode.
It begins and ends at accessible ports, has no offshore branch, supports
explicit joining of two unfinished paths, and requires an explicit choice when
more than one route or port is possible. Each cell consumes one route tile, one
construction placement, and $500; Merchant and Dynasty also consume two wood
and two iron. Minor shipping earns 1.5 times road revenue, doubles resource
production, and pays $50 maintenance per cell. A declared river bridge may
cross an existing straight perpendicular shipping lane without an extra fee;
the two explicit physical layers remain independent. Shipping costs, rewards,
income, crossings, strict replay, draft undo, and portrait controls are part of
the persisted v11 contract.

Direct rail construction is now playable as its own land route mode. Every
cell costs one route tile, one construction placement, and $500; Merchant and
Dynasty also consume two stone and two iron. Direct rail receives the approved
single-track revenue, production, and maintenance immediately. A direct railway
bridge atomically adds the rail cash/material requirements to the normal bridge
requirements per water cell. Rail route creation, extension, explicit joining,
town rewards, history, strict replay, save/resume, and draft undo are part of
the v12 contract.

Basic distribution centers are now playable. Each player has two lifetime
construction allowances. A center consumes the primary action and costs $2,000;
Merchant and Dynasty also spend four each of wood, stone, and iron. It occupies
one operational land route, remains independently owned, adds 24 storage, and
earns another full copy of its supporting route's revenue without maintenance.
A center may use a competitor route only through a shared endpoint town reached
by one of its owner's operational land routes. That direct shared access also
earns half the route revenue and collects its terrain resources on the first
and every other later eligible availability. The per-facility counter is
persisted and strictly replayed. Shipping, unfinished routes, duplicate centers
on one route, arbitrary nearby access, and more than two lifetime centers fail
closed. These costs, identities, ownership, counters, economics, portrait
controls, and strict replay form the v13 contract.

An owned center is now a legal four-direction land junction. New road or rail
branches receive stable child identities, retain the supporting route as their
parent, and may terminate only at a town. They use the approved destination
value plus the average of the supporting route's original endpoint values,
produce all three town vectors, and retain independent maintenance and owner
income. The facility multiplier applies once to each qualifying completed
route; direct shared-route revenue remains tied to the supporting route and is
not inherited by branches. Dynasty may upgrade a basic center to a terminal
for $4,000, eight each of wood/stone/iron, and three development moves, then to
a commercial hub for $6,000, twelve each, and six moves. Terminal and hub
storage is 48 and 72; their facility-income multipliers are 2× and 3×. These
branch and tier rules form the v14 contract.

Merchant and Dynasty players may now protect their completed route cells for
$500 fictional cash and one development move per occupied cell. Declared bridge
spans remain atomic. Protection is stored independently from route mode, remains
visible through color-independent board treatment and route summaries, and may
be undone as the latest development draft. Strict replay derives every protected
cell from committed history and rejects modified ownership, preset access,
costs, cells, or allowance use. Partial protection remains intentionally
distinct from the full-route immunity that the acquisition boundary will
enforce. These protection rules form the v15 contract.

Current network and gross-wealth standings are now calculated from committed
state. Gross wealth separates fictional cash, unused tiles, stored materials,
route assets, and facility assets; route/facility assets use the approved
standard investment basis and completion multipliers. Network scoring counts
unique operational owned and directly shared towns plus the starting village.
Configured round caps finish after a complete table rotation, collect no extra
income, preserve exact shared wins, persist completed state, and show results.
At rules version 16, unlimited and natural-endgame games remained active until
the bank/town countdown boundary was implemented. These scoring and cap-end
rules form the v16 contract.

Rules version `transport-local-17` adds that boundary. An empty bank with every
town connected makes the current round final. With towns still unconnected, the
current player may initiate a ten-round countdown; each other player may second
once, reducing the deadline by two rounds at the next round boundary while
preserving one complete remaining round. Completing every town during that
countdown makes the current round final. Configured caps still apply and the
earlier deadline wins. Route-tile resale is unavailable after endgame starts.
Local computer players now evaluate this countdown using only public committed
state: current standing under the selected victory condition, projected income
or unfinished expansion, difficulty, and shared opponent personality. They
initiate and second through the same validated commands as human players.

Rules version `transport-local-18` adds Dynasty route development. Individual
road, rail, and shipping cells advance through three levels for $500, one
development move, and the approved mode-specific materials per cell and level.
Multiple steps on one cell are legal within the six-move allowance. Bridges
upgrade atomically, rail conversion preserves level, and operational revenue,
production, and maintenance use the lowest common level across the complete
route. Upgrade spend also enters the standard asset basis.

Rules version `transport-local-19` adds voluntary owned-infrastructure recovery.
One ordinary cell or one complete declared bridge consumes one construction
placement per occupied cell and returns its physical tiles. Eligible actual
cash and material spend is recovered at 50 percent after per-structure material
flooring; bridge spend, placement fees, protection, operating expenses, and
free assets are not refunded. The origin component preserves the original route
identity, disconnected components become deterministic half-value owned
fragments, and board projections, storage, and score follow the resulting
topology. Distribution-center support cells and crossing layers remain guarded.

Rules version `transport-local-20` adds distribution-center decommissioning.
Unshared centers recover immediately. A center with operational shared use starts
an irrevocable three-round notice, retains existing benefits while pending,
blocks new branches and facility upgrades, and is removed automatically at
expiry or before earlier final scoring. Recovery returns half of accumulated
actual facility cash/material investment, recomputes storage and overflow, and
never restores a lifetime construction allowance. Routes that depended on the
removed center remain owned half-value physical fragments.

Rules version `transport-local-21` adds deterministic offline computer seats.
Each seat uses the shared stable opponent identity and independent difficulty.
The baseline policy chooses an unclaimed village and ordinary road placements
from public state, applies one visible micro-action at a time through the same
strict commands as human play, and ends its turn normally. It receives no
private information, discount, extra inventory, or extra allowance. Advanced
mode-specific strategy remains calibration work.

Rules version `transport-local-22` adds the exact fixed Merchant/Dynasty action
card catalog and irreversible private draw. The 45 physical cards across 22
approved variants use an isolated deterministic stream, a three-card hand cap,
and stored draw turns for later next-own-turn eligibility. Drawing consumes the
primary action. Pioneer has no deck, public history reveals no card identity,
and strict replay enforces deck/hand/retired conservation. Card effects remain
disabled until their individual timing and hostile-resolution contracts exist.

Rules version `transport-local-23` enables Railway Conversion and Route
Security. Railway Conversion atomically converts every remaining road cell of
a completed owned land route for free while preserving level and protection.
Route Security protects every remaining unprotected cell of a completed owned
route for free only when the six- or nine-cell card can finish the route. Both
retire the physical card, consume the regular-card allowance, preserve the
primary action, and replay exact target cells. Other effects remain disabled.

Rules version `transport-local-24` enables Production Boom. Playing the card
retires its physical instance, consumes the regular-card allowance, and
preserves the primary action. It doubles terrain materials and food cash
beginning with the owner's next collection for the card's one-, two-, or
three-collection duration. Multiple active cards multiply, decrement
independently only on the owner's collections, remain public while active, and
replay exactly. Local computer seats also use the three implemented non-hostile
effects through the ordinary validated commands.

Rules version `transport-local-25` adds atomic competitor-overpass recovery.
The overpass owner spends both construction placements, receives both generic
route tiles and half of eligible actual crossing cash/materials, and removes
the overpass layer and crossing record together. The underlying competitor
route remains intact and cannot remove its supporting cell before the overpass.
Route topology and strict replay use the ordinary recovery contract.

Rules version `transport-local-26` enables Construction Subsidy. A played card
retires immediately, preserves the primary action, and halves the approved
qualifying fictional cash costs for its current-and-subsequent owner-turn
duration. Multiple cards stack multiplicatively; materials and excluded costs
remain unchanged. Actual spend continues to control recovery while configured
ordinary prices control asset value, including free Railway Conversion and
Route Security investment. Strict replay reconstructs active effects, costs,
expiry, recovery, and valuation. Local computers use all enabled non-hostile
cards and may now construct direct rail/shipping, acquire exact facility
materials, build unambiguous town-to-town distribution centers, and upgrade
facilities through ordinary commands.

Rules version `transport-local-27` enables local Merchant/Dynasty public
trading. Offers exchange only fictional cash, wood, stone, and iron; both sides
must contain value and each player may keep at most three active offers.
Creating or modifying an offer reserves its assets immediately, material
escrow still consumes storage, versions prevent stale acceptance, and the first
valid acceptance settles both players atomically. Local creation, modification,
withdrawal, and acceptance occur only on the active player's turn without
consuming an allowance. Unaccepted offers release before final scoring, while
gross wealth counts escrow exactly once. Computer players publish, assess,
accept, and retire offers through the same validated commands without private
information advantages.

Rules version `transport-local-28` introduces the strictly replayed active
Rapid/Major Construction draft and integrates its independent fee-free
allowance with road, direct-rail, shipping, declared bridges, and competitor
crossings. Atomic structures must fit wholly inside the selected allowance.
The normal primary action and normal placement counters remain untouched;
ordinary mode, bridge, crossing, cash, and material costs still apply. A
card-funded operational route is required before turn submission, and undoing
the completing placement restores that requirement. The portrait client shows
normal and card allowance selection explicitly. Deterministic computer players
play a construction card only after simulating a legal completion path, then
use the same validated commands as a human player.

Rules version `transport-local-29` implements direct repositioning of
unfinished infrastructure. One open terminal road, rail, or shipping cell may
move atomically to another legal location on the same route by consuming two
normal construction placements. A declared road or rail bridge may move only
as one complete same-size span to another declared span. Route identity,
lineage, mode, and physical tile ownership remain unchanged; the source spend
is not refunded and the destination pays every normal mode, terrain, bridge,
crossing, cash, and material cost. Repositioning cannot use a construction-card
allowance, create a merger or branch, or move a distribution-center support or
competitor-crossing cell. It is committed immediately, strictly replayed, and
may complete the route and earn its ordinary one-time destination reward.

## Hostile lifecycle and timed lawyer cards — approved 2026-12-13

The first valid hostile action locks its target. Eligibility, price, foothold,
payer, recipient, and target state are fixed at initiation; later loss of the
attacker's foothold does not invalidate it. A locked target cannot be
developed, removed, repositioned, transferred, or used for a new distribution
center. After ordinary availability income, the defender resolves all pending
hostile actions before regular actions. One eligible reactive Legal Protection
card may be played during that defense opportunity without consuming the
regular-card allowance and blocks every currently pending hostile action.

A skipped or expired defense window never plays a card automatically. Existing
protection applies; otherwise the pending action succeeds. Permanent departure
and an endgame change that removes the defender's remaining regular turn cause
immediate resolution without an extra defense turn; existing Legal Protection
and acquisition immunity still apply. Attack cards retire when played and an
ordinary acquisition allowance is spent at initiation. Reserved cash releases
only when blocked or invalidated. Departed-player offers cancel and release
escrow; settled trades remain final. Administrative recovery cancels a pending
action only if its locked asset no longer exists.

One Legal Protection round lasts from activation until the beginning of the
protected player's next regular turn. Additional cards add full remaining
rounds rather than multiplying an effect. Proactive play consumes the regular
card allowance; reactive play does not. Skipped turns advance durations and
departure does not erase an active effect.

Cease and Desist begins after defensive review on the target's next turn; that
turn is restricted turn one. Durations add and decrement after each committed
or skipped target turn. It blocks road, rail, and shipping construction,
bridges, competitor crossings, direct repositioning, Rapid Construction, and
Major Construction. It does not block recovery or dismantling,
distribution-center work, upgrades, protection, rail conversion, acquisitions,
trading, purchases, card draws, or defensive cards. No unusable card is
involuntarily discarded.

The local portrait board now exposes fit, bounded zoom, pan, starting-village
focus, and selected-route focus without changing any engine coordinate or game
state. Its single-select information overlays cover ownership, infrastructure
type, town connections, committed route profitability, distribution-center
coverage, and the preset-appropriate resource, development, and protection
views without exposing private inventories or cards. The searchable Rules
guide and in-game help cover the complete generally
playable v31 boundary, including ordinary and card-based acquisitions. Human
players review the current turn's actions, unused allowances, and projected
next-turn net income before explicitly committing the turn. Completed games
retain an inspectable final board and show per-player network totals, assets,
card use, and a complete fictional gross-wealth breakdown.

Ordinary route acquisition and Hostile/Corporate Takeover now use the approved
locked, post-income defense lifecycle. Successful transfers preserve physical
investment, strip route protection, recompute storage/overflow, and grant three
rounds of immunity. Corporate Takeover may also claim an eligible distribution
center reached by a completed direct route. Initiation and every transfer
consequence are strictly replayed. Launch-strength computer economic strategy,
online authority remains outside this boundary. The approved preset-progressive
tutorial covers Pioneer routes/bridges/distribution centers, Merchant
resources/trading/cards/protection, and Dynasty development/advanced facilities;
it appears once when enabled and remains replayable from the in-game rules. The
twelve approved Phase 1 map names and layouts are pinned to their existing
immutable map version.
