# Gate 3 Transport playtest polish

Date: 2026-12-13

## Outcome

Transport Tinesty now has the approved optional first-game teaching flow,
ordinary-acquisition strategy for computer players, and an executable review of
the twelve approved Phase 1 maps. The local rules version remains
`transport-local-31`; this slice changes presentation and computer policy, not
gameplay rules or saved-state interpretation.

## Guided tutorial

- A new player may enable or disable the guided first-game tutorial during
  setup. Enabled tutorials appear once before play begins.
- Pioneer teaches routes, bridges, and distribution centers. Merchant adds
  resources, trading, action cards, and protection. Dynasty adds route
  development and advanced facilities.
- Tutorial copy is mechanical rather than strategic and is covered by an
  automated check that rejects strategy-language regressions.
- Every preset tutorial can be replayed from the in-game **Rules and how to
  play** panel.
- Enablement and completion are durable preferences included in the existing
  validated compatibility, recovery-export, and native preference boundary.

## Computer acquisition policy

- Computer players evaluate ordinary acquisitions from public validated state
  and execute them through the same command as humans.
- Connected Towns computers consider the projected unique-town gain, fixed
  four-times asset price, available cash after a two-route-tile reserve,
  difficulty, and personality.
- Gross Wealth computers skip ordinary acquisition because paying four times
  the acquired asset value directly harms the configured objective.
- Beginner and Intermediate policies are intentionally more conservative;
  Expert may buy a one-town gain when its reserve and price limits are met.
- No policy reads private cards, inventories, or future random values.

The one-seed full strategy matrix completed 216 games with zero engine
failures and 244 average validated micro-actions. It observed four ordinary
route acquisitions and five Hostile Takeover route acquisitions, all by Expert
seats; no facility acquisition appeared in this small sample. These counts are
instrumentation evidence, not launch-balance approval. Larger economic
calibration remains release work.

## Approved map review

`npm run review:transport-maps --workspace=@tinesty/web` audits the exact
approved map names, unique town names within each map, physical reachability,
port and bridge counts, minimum town separation, and board extents.

All twelve approved maps pass. Every town is reachable, each map's town names
are unique, and sparse/moderate/dense town placement spans the board. The
existing map version string remains unchanged to preserve saved-game
compatibility. Player-facing setup and guide text now describes these as
approved Phase 1 maps rather than review candidates.

## Verification

- 377 TypeScript tests pass.
- Web lint passes.
- The 19-route production build passes.
- The 216-game full sparse-map Transport matrix completes with zero engine
  failures.
- The one-seed unified verifier completes 9 Run Down, 9 Busted, 3 Investment
  Tinesty, and 3 bounded Frustration runs; all 12 Transport map previews; and 4
  completed Transport computer games with zero engine failures.
- The executable 12-map review passes.

No dependency, native synchronization, device installation, API, AWS,
publication, deployment, resource, or cost changed. The currently installed
native apps remain on `transport-local-30`; device synchronization and visual
acceptance of this source are intentionally deferred until devices are
available.
