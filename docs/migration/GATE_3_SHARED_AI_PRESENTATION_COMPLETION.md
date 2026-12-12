# Gate 3 shared AI presentation completion

Date: 2026-12-12

Status: Verified and installed on Android and iPad.

## Outcome

Busted and Investment Tinesty now join Run Down and Frustration on the shared
computer-turn presentation contract. All four games honor the Settings choice
for 1×, 2×, 4×, or instant computer presentation and expose a **Play now**
button that skips only the current presentation delay.

Busted keeps the dice and score state visible while the computer rolls and
keeps through normal engine commands. Its existing dismissible post-turn review
still shows every roll and kept tile. Investment Tinesty keeps the board, cash,
shares, merger state, and purchase state visible while each legal computer
decision advances.

## Race safety

Both games produce a stable key for each individual computer micro-action.
The shared turn gate permits only one timer or tap claim for that key, so a
timer/tap race or repeated taps cannot double-roll, double-buy, duplicate a
merger allocation, or skip a turn. Extra actions and multi-step purchase or
merger phases produce new keys and remain advanceable.

## Verification

- 235 TypeScript tests pass, including new Busted and Investment key-change
  regressions and the existing shared timer/tap gate tests.
- Web lint and the 19-route production build pass.
- No gameplay rule, persisted state, dependency, API, infrastructure, or
  deployment changed.

The synchronized debug/signed build was installed data-preservingly and
launched on the connected Android phone and iPad.
