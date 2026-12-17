# Gate 3 unified local-game verification

Date: 2026-12-12

## Outcome

Tinesty now has one deterministic command for exercising every headless local
engine that supports computer play plus Transport's bounded map probe and
strict local-computer completion boundary:

```text
cd apps/web
npm run verify:local-games -- 3 100
```

The optional arguments select the seed count and bounded Frustration turns per
game. The command covers every Run Down difficulty at 2/3/4 players, every
Busted length at 2/4/8 players, Investment Tinesty at 2/3/4 players, bounded
Frustration campaigns at 2/3/4 players, one two-turn Transport preview on each
of the 12 candidate maps per seed, and one completed two-computer Transport
game for each of the four geography families per seed.

The initial checkpoint run completed in 2.9 seconds: 27 Run Down games, 27
Busted games, 9 Investment Tinesty games, and 9 Frustration stress runs, with
zero engine failures. Current expanded verification uses 10 seeds and a
250-action Frustration bound: 90 Run Down, 90 Busted, 30 Investment Tinesty,
and 30 Frustration runs pass with zero engine failures, while 120 Transport
previews select two legal starting villages, commit one legal road turn per
player, and strictly serialize/replay after placement and turn completion.
Frustration reports its 8 completed and 22 valid bounded campaigns separately.
After `transport-local-21`, the current three-seed smoke run also completes 12
Transport games in an average 183 visible engine actions, alongside 36 map
probes. The original higher-volume evidence above remains historical evidence
for the other four engines.

This command complements, rather than replaces, the complete TypeScript suite,
production build, individual high-volume simulators, UI acceptance, and
native-device testing. Transport separately reports `boundedPreviews` and
`completedGames`; completed games use only the conservative approved
village/ordinary-road policy and configured/natural endgame, not unimplemented
advanced AI strategy. Candidate maps remain awaiting owner content approval.

No gameplay rule, dependency, save version, native device, API, AWS resource, publication, deployment, or cost changed.
