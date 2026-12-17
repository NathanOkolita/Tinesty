# Gate 3 Transport town-distribution correction

Date: 2026-12-13

## Defect

The 24 authored town seeds in each geography family are stored in
north-to-south reading order. Sparse and moderate candidates selected the first
10 or 16 seeds, which clustered their towns toward the northern portion of the
20 x 20 board.

## Correction

- Sparse and moderate candidates now sample their required town count at even
  intervals across the complete authored list, including both endpoints.
- Dense candidates retain all 24 authored towns unchanged.
- Every candidate is asserted to contain western, eastern, northern, central,
  and southern towns.
- Candidate map version `candidate-2026-12-13.1` keeps the corrected layouts
  distinct from previously saved candidates.
- Map names, geography families, terrain, bridge spans, density counts, and
  gameplay rules are unchanged.

## Verification

- 6 focused candidate-map tests pass, including validation, full-board town
  distribution, bridge checks, and physical town reachability.
- All 365 TypeScript tests pass.
- Web lint passes.
- The 19-route production build passes.
- Android and signed iOS native builds pass.
- The corrected build installed on the connected Pixel and iPad; Android also
  launched successfully.

An already-saved Transport session intentionally retains its versioned old
map. Start a new Transport playtest to inspect the corrected layout.

## Change and cost statement

No dependency, API, AWS, hosted deployment, publication, or billable resource
changed.
