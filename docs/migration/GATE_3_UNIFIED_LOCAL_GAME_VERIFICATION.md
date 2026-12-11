# Gate 3 unified local-game verification

Date: 2026-12-11

## Outcome

Tinesty now has one fast, deterministic command for exercising every headless local engine that supports computer play:

```text
cd apps/web
npm run verify:local-games -- 3 100
```

The optional arguments select the seed count and bounded Frustration turns per game. The command covers every Run Down difficulty at 2/3/4 players, every Busted length at 2/4/8 players, Investment Tinesty at 2/3/4 players, and bounded Frustration campaigns at 2/3/4 players.

The initial checkpoint run completed in 2.9 seconds: 27 Run Down games, 27 Busted games, 9 Investment Tinesty games, and 9 Frustration stress runs, with zero engine failures. Final expanded verification used 10 seeds and a 250-turn Frustration bound: 90 Run Down, 90 Busted, 30 Investment Tinesty, and 30 Frustration runs (240 total) passed with zero engine failures. Frustration reports normal bounded runs separately from finished games and its explicit unresolved stalemate boundary.

This command complements, rather than replaces, the complete TypeScript suite, production build, individual high-volume simulators, UI acceptance, and native-device testing. Transport Tinesty is excluded because approved final maps and route topology remain blocked by OPEN-15 and OPEN-01.

No gameplay rule, dependency, save version, native device, API, AWS resource, publication, deployment, or cost changed.
