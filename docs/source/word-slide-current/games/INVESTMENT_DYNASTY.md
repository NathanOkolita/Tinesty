# Investment Tinesty rules

> **Status:** Draft for review  
> **Rules version:** `investment-dynasty-draft-19`
> **Last updated:** 2026-12-11

This document is the editable source of truth for Investment Tinesty game
design. Change this document before changing an implemented rule. Released
matches must retain the immutable rules version with which they started.

The game was previously developed under the working name Investment Dynasty.
Internal identifiers, routes and storage keys retain that name for backward
compatibility. Player-facing application text uses **Investment Tinesty**.

Use **dynasty** in all game screens, instructions, API representations, and
player communications. Do not use *company* as an equivalent player-facing
term.

## Objective

The player with the most money after final scoring wins. A player who is in
debt cannot win. In online play, the winner keeps both their final money and
the most valuable dynasty present on the board when the game ends.

## Modes and players

- **Online:** asynchronous, turn-based play for two to four human players.
- **Offline:** pass-around play for one or more local human players, optionally
  mixed with computer-controlled players, with two to four total players.
- Each offline computer seat uses one unique approved Tinesty opponent and an
  independent Beginner, Intermediate, or Expert difficulty. Difficulty changes
  only legal strategy: Beginner favors lower-cost shares, Intermediate balances
  existing ownership and dynasty growth, and Expert also evaluates shareholder
  control. It never changes cash, tile draws, prices, or hidden information.
- Players may participate in multiple online games at the same time.
- Only online play allows a dynasty to persist beyond the game in which it
  appeared.
- An invited player may accept or decline an online-game invitation. A game
  does not begin until its required players have accepted.

## Editable rule values

These values are collected here so balancing changes are easy to find. A
released change to any value requires a new rules version.

| Rule | Default |
| --- | ---: |
| Board width | 8 columns (`A`–`H`) |
| Board height | 12 rows (`1`–`12`) |
| Tiles in each starting hand | 5 |
| Chance a draw uses a coordinate already on the board | 25% |
| Duplicate coordinates across all players' hands | Not allowed |
| Default starting capital | $10,000 |
| Maximum dynasty slots | 6 |
| Shares issued per dynasty | 25 |
| New-dynasty base share prices | $200, $300, or $400 |
| Share-price increase | $100 per connected tile beyond 2 |
| Safe dynasty size | 12 tiles |
| Majority merger bonus | 5 × absorbed dynasty share price |
| Minority merger bonus | 2 × absorbed dynasty share price |
| Tied-minority merger bonus | 1 × absorbed dynasty share price per tied player |
| Share exchange ratio during merger | 2 absorbed for 1 surviving |
| Maximum shares purchased after a turn | 3 total |
| Maximum debt | 50% of starting capital |
| End-condition dynasty size | 40 tiles |

The host may choose starting capital above $10,000. The selected starting
capital also determines the debt limit for that game. In online play, retained
winnings allow players to participate in later games with starting capital
above $10,000. Every player receives the standard $10,000 for the game. Each
player must commit the portion above $10,000 from their persistent bankroll
when accepting the invitation. A player cannot accept if they cannot afford
that commitment. Committed money is returned if the pending game is canceled
before it begins.

## Board and tiles

- The board is 8 columns across and 12 rows down.
- Coordinates run from columns `A` through `H` and rows `1` through `12`.
- Each available board space displays its complete coordinate as a muted label;
  the board does not use separate column and row headers.
- A tile identifies one board coordinate, such as `C7`.
- Tile assignment is random. When both kinds of coordinate are available, each
  draw has a 25% chance to select from coordinates already present on the board
  or in any player's hand, and a 75% chance to select from coordinates not in
  use. If the selected pool is empty, draw from the other pool instead.
- Coordinates in player hands are globally unique: no two players may hold the
  same coordinate, and a player may not have a duplicate within their hand.
- Tiles are connected only when they share a horizontal or vertical edge.
  Diagonal contact does not connect tiles. This orthogonal-only rule applies to
  dynasty formation, growth, division, dissolution, and mergers.

## Setup

1. Create a game for two, three, or four players.
2. Select online or offline play.
3. For offline play, select how many seats are local humans. Remaining seats
   are computer controlled. Assign each human a unique animal name. Human
   turns use a pass-the-device handoff screen. Assign every computer a unique
   approved opponent and difficulty; Intermediate is the default.
4. Select starting capital; the default is $10,000 per player.
5. For online games above $10,000, verify and commit each accepting player's
   required persistent-bankroll contribution.
5. Determine turn order as part of the immutable initial game setup.
6. Give every player five randomly assigned coordinate tiles.
7. Every player begins with the selected starting capital and no shares.
8. The board begins empty.

For online games, the server generates and stores the complete initial setup.
Clients must not choose their own tiles or turn order.

## Turn sequence

Each turn proceeds through the following phases:

1. **Optional exchange:** If the player has an unplayable tile, they may
   exchange at most one unplayable tile for a randomly assigned replacement.
   This does not consume the turn.
2. **Required tile play:** Place one coordinate tile from the hand.
3. **Resolve board effects:** Add or remove the board tile, then resolve dynasty
   creation, growth, dissolution, or merger.
4. **Resolve merger decisions:** When applicable, award shareholder bonuses and
   let players keep, sell, or exchange shares in turn order beginning with the
   player who initiated the merger.
5. **Optional share purchase:** Buy up to three total available shares from any
   active dynasties.
6. **Draw:** Add one randomly assigned coordinate tile to return the hand to
   five tiles.
7. **End-turn check:** If an end condition is available, the current player may
   end the game; otherwise advance to the next player.

If a player has no valid tile to play, they may exchange one tile and receive a
replacement without losing the turn. If the replacement is also unplayable,
it is redrawn repeatedly until the player receives a playable tile. This still
counts as the turn's single exchange.

An unplayable tile is visibly marked on the board. Selecting it offers the
exchange action. After an exchange, the replacement is playable and the player
continues the same turn, but cannot exchange a second tile that turn.

## Playing a tile

- If the selected coordinate is empty, add a tile at that coordinate.
- If the selected coordinate already contains a tile, remove that tile from the
  board.
- The played coordinate tile leaves the player's hand in either case.
- Resolve all resulting connected groups before the share-purchase phase.

## Forming and growing dynasties

A dynasty is active while at least two connected board tiles belong to it.

When a play connects otherwise independent tiles into a group of two or more,
the player may:

- create a new dynasty, if one of the six permanent in-game dynasty slots has
  never been used; or
- use an eligible persistent dynasty they own in online play.

When a dynasty is created:

1. Generate its name from a city name plus a short, non-meaningful unique
   suffix.
2. The founding player chooses an available display color for that game.
3. The founding player selects a base share price of $200, $300, or $400. A
   persistent dynasty instead uses its persisted base share price.
4. Create a supply of 25 shares.
5. Give the founding player one share at no cost, if a share is available.

City names are selected without replacement within a game, so two dynasty
slots never use the same city. The embedded naming pool is based on the U.S.
Census Bureau Vintage 2025 estimates for incorporated places with a 2025
population greater than 100,000. A state abbreviation distinguishes qualifying
places that share the same city name.

When an added tile connects to one existing dynasty, it joins that dynasty.
The current share price is:

`base share price + (connected tile count - 2) × $100`

Only tiles beyond the first two increase the price. For example, a dynasty
with a $200 base share price and 40 connected tiles is worth $4,000 per share:
`$200 + (40 - 2) × $100`.

## Removing tiles and dissolving dynasties

Removing a tile reduces the size and value of any affected dynasty. If the
dynasty has fewer than two connected tiles after removal, it dissolves.

Players retain their shares in a dissolved dynasty. Those shares have no value
at final scoring unless that dynasty is restarted before the game ends.

A created dynasty permanently occupies one of the game's six dynasty slots.
If it dissolves, its slot, generated name, color, original base share price,
share supply, and player holdings remain unchanged for the rest of that game.
Its base share price never resets or changes when it dissolves or restarts.
Whenever a play would form a dynasty, every dissolved dynasty occupying a slot
is offered as a restart option. Restarting uses that dynasty's existing name,
color, original base share price, remaining share supply, and existing player
holdings. The restarting player receives the free founding share if one remains
in its supply.

When removing a tile splits a dynasty into disconnected groups:

1. The uniquely largest remaining connected group keeps the original dynasty.
2. If the largest groups are equal in size, the player who caused the split
   chooses which tied group keeps the original dynasty.
3. Every other split-off group containing at least two connected tiles must be
   assigned a newly started dynasty. The player who caused the split makes the
   new-dynasty choices and receives the free founding share for each new
   dynasty when a share is available.
4. Split-off groups containing only one tile remain unaffiliated.
5. Before accepting the play, the game calculates how many additional dynasty
   sections the split requires. Each section may use an unused slot or restart
   a dissolved dynasty in its existing slot. If there are not enough available
   slots for every qualifying section, removal is illegal and that coordinate
   tile is unplayable.

## Merging dynasties

Connecting two dynasties may initiate a merger.

- Two dynasties that each have at least 12 tiles are safe and cannot merge.
- A coordinate tile that would connect two or more safe dynasties is
  unplayable, even when it would also connect one or more unsafe dynasties.
- When a coordinate touches exactly one safe dynasty, any connected unsafe
  dynasties may be absorbed into that safe dynasty normally.
- Otherwise, the smaller dynasty is absorbed by the larger dynasty.
- When the dynasties are the same size, the player who initiated the merger
  chooses which dynasty survives.
- The connecting tile joins the surviving dynasty.

For each absorbed dynasty:

1. Determine share ownership immediately before absorption.
2. Award the majority shareholder a bonus equal to five times the absorbed
   dynasty's current share price.
3. Award the minority shareholder a bonus equal to two times the absorbed
   dynasty's current share price.
   If there is no minority shareholder, award this bonus to the majority
   shareholder in addition to the majority bonus.
4. If multiple players tie for majority, each tied player receives two times
   the current share price. No separate minority bonus is awarded under this
   interpretation.
5. If multiple players tie for minority, each tied minority player receives
   one times the current share price.
6. Starting with the player who initiated the merger and continuing in turn
   order, each shareholder may split their absorbed shares among these choices:
   - keep shares for a possible future restart;
   - sell shares to the supply at the absorbed dynasty's current share price;
   - exchange two absorbed shares for one available share in the surviving
     dynasty.

When one tile connects three or more dynasties, the player who initiated the
merger chooses which eligible dynasty is processed first. Complete that
dynasty's bonuses and every shareholder's keep, sell, or exchange decisions
before processing the next dynasty selected by the initiating player. Dynasty
sizes, values, available shares, and player holdings are updated between each
step.

All merger bonuses use the absorbed dynasty's current **share price**. For
example, when its share price is $1,000, a majority bonus is $5,000 and a sole
minority bonus is $2,000. When there is no minority shareholder, the majority
shareholder receives both bonuses, totaling $7,000 in this example.

## Buying shares and debt

- After resolving the played tile, the current player may buy up to three total
  shares across any active dynasties.
- A share may be purchased only if it remains in that dynasty's 25-share supply.
- Shares are purchased at the dynasty's current share price.
- A player's bank balance may fall as low as negative 50% of that game's
  starting capital.
- A purchase that would exceed the debt limit is not allowed.

## Ending the game

Before placing a tile at the start of their turn, the current player may end the
game when either condition is true:

- at least one active dynasty contains 40 or more tiles; or
- every active dynasty is safe and no additional dynasty can be formed.

No additional dynasty can be formed when the board has no pair of orthogonally
adjacent open coordinates that could be filled to form a new dynasty. Because
later plays can remove existing tiles and change this condition, the game does
not end automatically. Show the eligible current player an end-game option
before they place a tile; ending requires confirmation.

## Final scoring

1. Award majority and minority bonuses for every active dynasty as though each
   were being settled, without merging it.
2. Pay each player the current share price for every share they own in each
   active dynasty.
3. Shares in dissolved dynasties are worth zero.
4. Add all payouts to each player's bank balance.
5. Rank players by final bank balance.
6. A player in debt cannot win. The eligible player with the greatest final
   bank balance wins.
7. In online play, the winner adds their final money to their persistent
   bankroll and keeps the most valuable dynasty present on the final board.
   Losing players retain none of their final game balance, and their committed
   high-stakes capital is not returned.
8. If two or more dynasties have the same greatest value, the winner chooses
   which tied dynasty to keep.
9. A retained dynasty's base share price becomes its final share price from
   this game. If it is brought into a later game, that persisted price is its
   new starting base share price.
10. If players tie for the greatest eligible final bank balance, record the
    game as a draw. No tied player records a win, but every tied leader retains
    their own final money in their persistent bankroll.
11. No dynasty is awarded after a draw. Every dynasty tied for greatest final
    value is permanently retired.

## Statistics and leaderboards

Investment Tinesty has separate World, Friends, and Local views.

- The dynasty leaderboard ranks the 100 most valuable persistent dynasties.
- Results are partitioned into two-, three-, and four-player games.
- Track games played, games won, and win percentage for each player-count
  partition.
- A draw counts as a game played but not as a win for any player.
- World and Friends statistics use verified online games.
- Local achievements may include completed offline and online games stored on
  the device.
- Offline dynasties do not persist and cannot enter the persistent-dynasty
  leaderboard.

## Online authority and history

- The server is authoritative for setup, tile draws, legal moves, share supply,
  money, debt, dynasty state, scoring, and turn order.
- Every command includes the match ID, expected state revision, and a unique
  command ID so retries are idempotent.
- Invitations remain pending until accepted or declined and do not create an
  active turn obligation before acceptance.
- Persist an append-only turn history plus a materialized current state.
- Store the immutable rules version on every game.
- A player may have multiple ongoing games.
- REST and push notifications are sufficient for turn-based play; persistent
  WebSocket connections are not required initially.

## Engine-readiness status

The core rule conflicts identified during the draft review are resolved. Any
new ambiguity found while writing executable examples or tests must be added to
this document and reviewed before its behavior is encoded in a released rules
version.

Implementation has begun with a versioned TypeScript rules foundation and an
in-app local-play surface. The current foundation covers board coordinates,
orthogonal adjacency, initial hands and turn order, add/remove tile actions,
replacement draws, automatic computer turns and share buying, turn history,
dynasty creation and restart, share-price calculation, dynasty splits and
mergers, shareholder allocation, the six-dynasty limit, safe-dynasty connection
legality, and resumable local offline games. Production computer strategy,
durable server persistence, and server-authoritative online turns remain to be
implemented.
