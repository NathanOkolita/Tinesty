# Gate 3 — expandable profiles and play biographies

## Outcome

Saved Dickens profiles now expand into a full portrait and two deliberately
separate biographies: the supplied literary biography and a locally derived
Tinesty play biography.

## Persistence and privacy

The play record is stored as `platform / play-personality:v1` in the existing
profile-scoped statistics repository. Career completion receipts prevent a
result from being counted twice. Browser development uses its isolated mock.
Profile deletion and lifetime-statistics reset already remove the record.

The record contains only completed-game counts, positive results, game IDs,
and approved AI opponent IDs. It contains no provider identity, contact data,
free text, or behavioral telemetry outside Tinesty. Generated text describes
observed play style and explicitly avoids psychological diagnosis.

## Rollback

Remove the profile-detail component and personality metric writes. Existing
rows are harmless versioned statistics values and can be deleted through the
ordinary statistics reset. No database downgrade is necessary.

## Verification

- Focused personality and repository tests pass.
- Full client lint and the 20-route production build pass.
- Guarded Capacitor synchronization and authoritative marker checks pass.
- Android debug and signed iOS device builds pass.
- Data-preserving replacement installation and launch pass on the connected
  Pixel and iPad.
