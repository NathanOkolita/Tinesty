# Investment Tinesty controlling rules

Status: approved, 2026-12-17
Rules version: `investment-dynasty-draft-20`

This document is the authoritative overlay for Investment Tinesty. It
supersedes conflicting Investment wording in recovered source documents while
leaving the recovered files unchanged for provenance. Mechanics not revised
here continue to follow
`docs/source/word-slide-current/games/INVESTMENT_DYNASTY.md`.

The internal `investment-dynasty` identifiers remain compatibility names.
Player-facing text uses **Investment Tinesty** and **dynasty**.

## Coordinate draws and hands

- Coordinates in all players' hands are globally unique.
- When both draw pools are available, a draw has a 25% chance to use a
  coordinate currently occupied on the board but not held in any hand.
- The other 75% uses a coordinate absent from both the board and every hand.
- If the selected pool is empty, draw from the other pool.
- A tile being exchanged is excluded from its immediate replacement draw.
- These rules do not make a player's hidden hand visible to another player.

## Splits, mergers, and dynasty slots

- A uniquely largest connected group created by a split retains the original
  dynasty. When the largest groups tie, the initiating player selects which
  tied group retains it.
- Every other split group of at least two tiles requires an unused slot or the
  restart of a dissolved slot. A split is illegal when insufficient slots are
  available.
- A merger involving three or more dynasties is processed sequentially in the
  initiating player's selected order. Each absorbed dynasty completes bonuses
  and all share allocations before the next absorption.
- Once created, a dynasty permanently owns its in-game slot, name, color,
  original base value, share supply, and holdings for that match. Dissolution
  does not release or reset that identity; the slot may only restart that
  dynasty.

## Optional endgame

At the start of a turn, before a tile is played, the current player may choose
to end the game when either:

1. an active dynasty contains at least 40 tiles; or
2. every active dynasty is safe and no legal sequence can form or restart a
   dynasty without first removing a tile belonging to an active dynasty.

The second condition uses actual legal board state, affiliation, and available
unused or dissolved slots. It is not satisfied merely by a simple count of
empty adjacent spaces. The game prompts the player; it does not end
automatically.

## Final result classifications

- Exactly one eligible highest-bank player produces a **winner** result.
- Two or more eligible players tied for the highest final bank produce a
  **draw** result.
- If every final bank is negative, the result is **no winner**. It is not a
  draw or a win. No dynasty is awarded, nobody retains final money, and
  high-stakes commitments follow the ordinary nonwinner forfeiture rule.

## Online persistent dynasty portfolio

- A player may own at most 15 persistent dynasties, including dynasties
  reserved for accepted matches. A reserved dynasty cannot enter another
  match.
- A decisive winner retains the persistent dynasties they brought and may
  acquire the eligible final-board dynasty with the largest tile count. If the
  eligible leaders tie in tile count, the winner chooses one.
- An acquired dynasty's persistent base value becomes its final share price.
- A losing player does not retain dynasties committed to that match.
- A draw restores each player's original committed dynasties and awards no new
  dynasty.
- A player at the 15-dynasty cap must retire an owned dynasty or decline the
  acquisition before settlement can complete.

## Capital, debt, and scaling

- The match uses one selected starting-capital amount for every player. The
  first $10,000 is supplied by the match.
- For starting capital above $10,000, each accepting online player reserves the
  excess from their fictional career bankroll.
- A decisive winner retains a positive final bank. Nonwinners retain no final
  bank and forfeit their reserved excess. A draw restores reservations and
  creates no career profit.
- Higher starting capital does not automatically scale founding values, share
  prices, merger bonuses, purchase limits, or any other price. Persistent
  dynasty base values can naturally create higher-value play.
- The debt floor is negative 50% of the selected starting capital.

All currency is fictional and non-redeemable. No real-money wagering or
cash-equivalent reward is permitted.

## Implementation boundary

Draft 20 makes the local result model explicitly distinguish `winner`, `draw`,
and `no-winner`. Existing local draw pools, globally unique hands, splits,
sequential mergers, permanent slots, and endgame legality already implement
the approved local rules and are protected by engine tests. Online portfolio,
capital reservation, career settlement, and server-authoritative command
handling belong in the future Investment server adapter and must not be
approximated only in the client.
