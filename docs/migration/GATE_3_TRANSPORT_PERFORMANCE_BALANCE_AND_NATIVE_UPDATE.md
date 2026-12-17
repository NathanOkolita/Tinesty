# Gate 3 Transport performance, balance, and native update

Date: 2026-12-14

## Scope

This checkpoint completes the four approved follow-up steps after the first
Transport balance audit:

1. profile and optimize the deterministic validation/simulation path without
   weakening strict replay or legality checks;
2. rerun all-map and comparable balance evidence;
3. review the results without silently changing approved values; and
4. build the current native clients and install them where the device path is
   available.

It also records the current cross-game AI and avatar boundary so that later
work does not confuse implemented difficulty controls with unfinished opponent
personality and artwork.

## Safe performance change

Dense-game CPU evidence identified repeated route graph validation inside
`projectTransportInfrastructure` as the dominant avoidable cost. The public
`transportRouteCellDirections` boundary still validates an untrusted route.
The projection now validates each route once, then uses a private unchecked
direction helper only for cells from that already-validated route.

No validation cache was accepted. A cache keyed only by object identity could
allow a mutated route to bypass validation, and a full route-signature cache
regressed the benchmark. Event-indexed scoring and whole-route direction
precomputation were also measured and reverted because they were slower.

The balance analyzer accepts an optional approved map ID, allowing exact
single-map profiling and comparable evidence without changing simulation
semantics.

### Performance evidence

- Exact dense scenario before: 204,433 ms.
- Exact dense scenario after: 77,242 ms.
- Improvement: approximately 62%, with identical 718 actions, 878 events,
  scores, route counts, facilities, cards, acquisitions, and end reason.
- Historical 12-map smoke: 566,417 ms.
- Current complete 12-map smoke: 329,157 ms, approximately 42% faster.

## Balance evidence and review

The complete 12-map smoke passed without a simulation failure and exercised
roads, rail, shipping, facilities, action cards, and acquisitions. It is a
breadth check, not a difficulty comparison, because map density, preset,
player count, and difficulty intentionally vary together.

A fixed `river-valley-moderate` representative run crossed the approved
configuration dimensions in 55 completed games:

- 0 failures and 5% tie rate;
- beginner average: 2.93 connected towns and $124,051.97 fictional wealth;
- intermediate average: 2.71 connected towns and $177,559.43 fictional
  wealth;
- expert average: 3.57 connected towns and $253,411.81 fictional wealth;
- Network games had an 11% tie rate; Gross Wealth games had no ties;
- 40 games ended at the configured cap and 15 through the approved countdown;
- no game reached the natural end condition on this sample;
- acquisitions were observed on dense maps but not this moderate map;
- shipping is not available on River Valley and was therefore correctly absent
  from the comparable sample.

The evidence supports the current expert separation, but it does not justify
an automatic economy or end-condition change. Natural-end frequency and
beginner/intermediate Network ordering remain manual balancing topics, not
engine correctness defects.

## Verification

- focused Transport route/infrastructure/scoring/simulation tests: 21/21;
- complete TypeScript suite: 381/381;
- web lint: pass;
- 19-route production build/static export: pass;
- Capacitor Android/iOS synchronization: pass;
- Android debug build: pass;
- Android data-preserving install, launch, and live PID verification: pass;
- signed iOS device build: pass;
- iPad install: blocked after two attempts by the local Apple device-service
  tunnel timing out while enabling the developer disk image. The signed app is
  retained at
  `/tmp/tinesty-ios-device-20261214/Build/Products/Debug-iphoneos/App.app`.

## AI and avatar boundary

The shared evaluator now covers all five local multiplayer engines: Run Down,
Frustration, Busted, Investment Tinesty, and Transport Tinesty. Each exposes
Beginner/Intermediate/Expert selection, shared pacing, and generated local
human identity setup. Word Slide is a solo game and has no opponent AI.

Remaining AI work is game-specific personality expression and calibration:
the twelve approved Dickens opponents should make measurably different legal
choices independently of difficulty in every engine. Transport currently has
the broadest personality policy. The other engines require a documented
personality-policy matrix and rotated-seat regression thresholds.

Human player identities already follow the approved generated adjective plus
animal rule with selectable animal avatars and no free-text names. Their
current visual treatment is emoji. The approved original colorful Victorian
square portraits for the twelve AI opponents, plus a coherent original animal
avatar set for humans, remain artwork and integration work.

## Decision and operational impact

- No approved gameplay rule, economy value, rules/save version, or public API
  changed.
- No dependency changed.
- No AWS call, hosted deployment, remote resource, or cost was created.
- Rollback is limited to the private unchecked direction helper call inside
  the already-validated projection and the analyzer's optional map filter.
