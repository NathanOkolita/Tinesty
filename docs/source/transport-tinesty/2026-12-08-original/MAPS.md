# Maps

## Launch library
12 pregenerated 20 × 20 maps, not generated geometry per match. Original 4 geography families × 3 town densities are authoring targets only, no separate world-type setup selector (Decision 181). Names and actual layouts not created yet.

| Design family | Approx. water | Sparse (10) | Moderate (16) | Dense (24) |
|---|---:|---|---|---|
| Continental | 10% | 1 map | 1 map | 1 map |
| Balanced | 25% | 1 map | 1 map | 1 map |
| Maritime | 40% | 1 map | 1 map | 1 map |
| Archipelago | 55% | 1 map | 1 map | 1 map |

Geography proportions illustrative targets inherited from Decision 3, not separate player-selectable generation profiles. Map library allows specific selection or random selection in all match categories, preview geography. Density inherent to map: sparse bank 90/default 15 rounds, moderate 120/25, dense 150/40. All support 2–4 players and 2 DC lifetime builds per player. Five starting tiles each independent of bank. 30×30 and 40×40 deferred; do not expose unavailable sizes.

## Data definition
Versioned data files, independent of rules engine. Include stable map ID/version, display name, dimensions, fixed land/water grid, neutral towns with stable IDs and themed permanent names, port eligibility and legal river bridge spans, town density, bank supply, default cap, supported players/DC limit (or references to validated config). No custom map editor. Town names remain despite growth/shrink; resource labels not determined by name. Suggested geographic naming styles: Ironwood, Stonehaven, Oakridge; Harborview, Saltwick; Summit, Pinecrest; Coral Bay, Windhaven. These are examples, not approved final map data.

## Resource initialization
At match start, independently randomized land resources with target distribution wood 30%, stone 30%, iron 15%, food 25%. No clustering or per-start balancing. Water always food. Expose full resulting resource map before village selection. Pioneer ignores terrain resource economics. Resource type remains unchanged under infrastructure. Seed hidden, use independent stream; do not regenerate on reload or village selection timeout. Fixed geography never changes with randomized resources.

## Validation requirements
- Exact 20×20 coordinates; valid terrain; unique town IDs/names/positions; no adjacent orthogonal towns (at least one terrain cell between), port orthogonal water adjacency.
- Towns accessible via legal land routes, designated 1–2-cell river bridges or port-to-port shipping; all towns physically reachable under construction rules (not necessarily connected by one player).
- No invalid bridge spans or contradictory port metadata; every map supports requested player counts and multiple reasonable starting villages; avoid inaccessible islands with no usable port or required connections to unavailable types.
- Verify that total tile supply is reasonable for town coverage; use headless connectivity checks and Phase 2 simulations, not automated path suggestions in human UI. Suggested quality goal from earlier discussion: every starting village has a plausible route to another town within five generic tiles, but this was not approved as a hard requirement after switching to pregenerated maps.
- Fixed maps can be visually reviewed; automated tests for all 12. Random resource distribution not balance-validated per match; bank material purchase is fallback. OPEN-05 covers exact percentage sampling vs quotas and board edges.
