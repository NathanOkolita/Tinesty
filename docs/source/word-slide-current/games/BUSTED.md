# Busted rules

> **Status:** Draft for implementation and playtesting
>
> **Rules version:** `high-roller-draft-5`
>
> **Last updated:** 2026-12-11

This document is the editable source of truth for Busted game design.
Change this document before changing an implemented rule. Released online
matches must retain the immutable rules version with which they started.

Busted is an original Tinesty press-your-luck tile game. Player-facing
text and artwork must use the name **Busted** and must not use another
game's brand, rulebook wording, artwork, or trade dress.

## Objective

Be the first player to bank exactly the selected target score. Going over the
target busts the current turn; the player receives no points from that rolling
session.

## Modes and players

- Busted supports two through eight players.
- **Offline:** one or more local human players with optional computer players.
  Human turns use pass-around handoff screens and unique animal names.
  Each computer seat selects a unique Tinesty opponent and an independent
  Beginner, Intermediate, or Expert difficulty. Beginner takes substantial
  avoidable rolling risk and accepts tempting carry-over; Intermediate retains
  conservative banking and accepts only higher-dice carry-over; Expert balances
  a larger session target while declining reduced-dice carry-over. Difficulty
  never changes scoring or reveals future rolls.
- **Online:** two through eight human players using persistent,
  server-authoritative turns.
- Online statistics include win percentage and highest score banked in one
  rolling session. Offline games do not affect online statistics.

## Game lengths

| Game | Exact winning score |
| --- | ---: |
| Fast | 500 points |
| Normal | 1,000 points |
| Extended | 1,500 points |

## Tiles and randomization

- Every rolling session begins with six blank tiles unless the player accepts
  an eligible carry-over offer.
- Pressing a blank tile independently generates an integer from 1 through 6
  with equal probability. The result remains visible until that tile is kept,
  rerolled, or the turn ends.
- A player must reveal every currently available tile before choosing which
  scoring tiles to keep. Revealing tiles individually must not allow a player
  to stop the roll after seeing only some results.
- A **Roll all** action may reveal all currently available tiles at once. It
  uses the same independent random result for each tile as pressing them one
  at a time.
- Online values are generated or committed by the server. Clients cannot
  choose or replace a revealed value.

## Draft scoring table

These are editable balance values. Special-combination values use a common
six-number press-your-luck scoring scale divided by ten.

| Combination | Score |
| --- | ---: |
| One `1` | 10 |
| One `5` | 5 |
| Three `1`s | 100 |
| Three `2`s | 20 |
| Three `3`s | 30 |
| Three `4`s | 40 |
| Three `5`s | 50 |
| Three `6`s | 60 |
| Four of a kind | 100 |
| Five of a kind | 200 |
| Six of a kind | 300 |
| Three pairs | 150 |
| `1` through `6` | 150 |
| Two sets of three | 250 |
| Four of a kind plus a pair | 150 |

Every selected tile must belong to a scoring single, set, or special
combination. Non-scoring tiles cannot be kept.

## Turn sequence

1. Begin with six blank tiles, or accept eligible carry-over tiles and points
   from the previous non-busting player.
2. Press every available tile to reveal its number face.
3. If the roll contains no scoring combination, bust and end the turn.
4. Select one or more scoring tiles to keep.
5. If keeping the selection would make the player's total exceed the exact
   target, bust and end the turn.
6. Add the selection to the rolling-session score.
7. A player not yet on the board may bank only after reaching at least 60
   points in that single rolling session. A player already on the board may
   bank any positive session score, including before rolling their last
   available tile.
8. Either bank the eligible session score and end the turn, or reveal the
   remaining tiles again.
9. When all six tiles have scored, all six become available again and the
   player may continue the same rolling session.
10. Banking exactly the target ends the game immediately.

## Carrying the previous player's session

- A player is **on the board** only after banking at least 60 points from one
  rolling session. Scores from separate turns cannot be combined to meet this
  opening threshold.
- When a player banks without busting and leaves unrolled tiles, the next
  player may accept the remaining tiles and the previous player's complete
  banked session value as the starting value of a new rolling session.
- The previous player keeps the points they banked regardless of the next
  player's choice or result.
- Only a player already on the board may accept the carry-over offer.
- A player who accepts a carry-over offer must roll the available tiles at
  least once before banking. The inherited score cannot be banked without a
  new roll.
- Declining starts a normal turn with six blank tiles and zero session points.
- Accepting and then busting awards no new points to the accepting player.

## Exact-score rule

The selected target is a hard ceiling. For example, in a 1,000-point game a
player with 960 banked points who has accumulated 40 session points would bust
if their next required kept selection adds more than 0 points. A player may
choose a smaller valid scoring subset when the revealed tiles provide one;
they are not required to keep every scoring tile.

## Computer players

Computer players use the same visible information, randomization, scoring,
carry-over, exact-target, and bust rules as humans. Difficulty may change risk
tolerance but must not change number probabilities or inspect future results.
After a computer player banks or busts, its completed rolls remain visible for
15 seconds so local human players can review what happened before play moves
on visually.

## Online records and validation

- The server stores the rules version, target, player order, random outcomes,
  kept selections, carry-over decisions, banked sessions, busts, and winner.
- The server validates every kept selection and calculates all scores.
- Win percentage is wins divided by completed online games.
- Highest single rolling-session score is the largest score successfully
  banked during one online turn, including an accepted carry-over value.

## Open playtest decisions

- Confirm whether the draft values for four, five, and six of a kind and all
  six-tile special combinations feel balanced at the 500/1,000/1,500 targets.
- Confirm whether a carry-over offer should survive a hot-tile roll that used
  all six tiles; the current draft offers carry-over only when tiles remain.
- Define computer risk profiles after baseline gameplay is playable.
