# Remaining game-rule recommendations

Date: 2026-12-17

Status: **owner review required; not authoritative gameplay rules**

This review covers the remaining item-one decisions for Busted, Frustration,
Word Slide, and Transport Tinesty. It does not change an engine, rules version,
save, API, database, or deployed resource. Accepted decisions must move into
the controlling game specifications before dependent server-adapter work.

## Busted

### B-1 — launch scoring table

**Recommendation:** retain the complete `high-roller-draft-5` scoring table for
the first authoritative online version. Treat later balancing as a new rules
version supported by simulation and human playtest evidence; do not block the
adapter waiting for speculative tuning.

### B-2 — hot-tile carry-over

**Recommendation:** preserve current behavior. A carry offer exists only when
the banking player leaves one through five unkept tiles. Scoring all six tiles
refreshes that player's own rolling session but leaves no reduced tile set for
the next player, so it creates no carry offer.

### B-3 — computer review timing

**Recommendation:** supersede the fixed 15-second-only wording with the shared
AI presentation preference. Use 15 seconds at 1×, 7.5 seconds at 2×, 3.75
seconds at 4×, and suppress the blocking review at Instant. The review remains
dismissible at every visible speed, and the public roll/keep summary remains
available in turn history.

These decisions preserve the current scoring and carry engine while resolving
the presentation conflict.

## Frustration

### F-1 — ordinary team Elo

**Recommendation:** keep team Elo separate from individual Elo. Capture each
player's team rating at match start. Each team's strength is the arithmetic
mean of its two starting ratings. Compare the two team strengths with the
platform Elo formula (`K=32`, 400-point scale); actual result is 1, 0.5, or 0.
Apply the same integer delta to both teammates. Round the winning team's delta
half away from zero and apply the exact opposite delta to both opponents, so
the four-player update is deterministic and zero-sum.

### F-2 — resignation in a ranked team game

**Recommendation:** follow the shared resignation exception. Only the first
resigning player receives a one-time team-Elo deduction, calculated as an
actual score of 0 against the opposing team's average start rating with
`K=32`. Round half away from zero. The teammate and opponents receive no Elo
change, the match becomes noncompetitive, and terminal play creates no further
rating update.

This makes the existing platform resignation policy executable without
penalizing the nonresigning teammate.

## Word Slide

### W-1 — authoritative version support

**Recommendation:** accept new posts and challenge attempts only for an exact
server-supported tuple of mode, pace, rules version, and dictionary version.
Never accept arbitrary client labels or silently validate them with the current
dictionary. Keep the existing public compatibility identifiers until a
versioned migration is approved; local save-schema versions remain separate
from online gameplay versions.

### W-2 — timed versus casual validation

**Recommendation:** validators receive the pinned pace explicitly. Timed
Standard and Lightning enforce the 120-second base plus earned bonuses and may
award remaining-time points. Casual Standard and Lightning do not count down,
never award remaining-time points, and may be posted only at or below ten
minutes. Waterfall remains timed only. All modes continue enforcing ordered
move timestamps and the one-use first-attempt reservation.

### W-3 — dictionary and historical results

**Recommendation:** pin every posted board to the exact dictionary artifact
used for validation. Prior `VERIFIED` results remain valid and are never
rescored because a dictionary changes. If a pinned validator/dictionary is no
longer available, keep the board and verified results readable but disable new
attempts. Preserve unsupported local saves read-only rather than revalidating
or rewriting them.

### W-4 — replay authority

**Recommendation:** retain immutable initial conditions plus the complete
ordered replay. PostgreSQL remains authoritative for identity, version,
validation status, checksum, and derived result; S3 may hold the complete
payload through the existing object-storage boundary. A submission is scored
only by the server's pinned validator. The server must not trust client score,
word count, longest word, milestone, completion, or remaining-time totals.

These recommendations expose two existing legacy-API gaps for later repair:
client-supplied version labels are currently trusted as metadata, and casual
and timed submissions currently share scoring paths that can apply timed
bonuses incorrectly.

## Transport Tinesty

### T-1 — ranked discovery and notifications

**Recommendation:** apply the later platform rules. Use persistent open or
private lobbies, not automatic matchmaking or widening searches. A ranked
lobby may start only when the highest and lowest participant ratings for that
preset/victory partition differ by no more than 300. Online turns have no
countdown deadline or reminder notification. Public trade offers always create
an in-app event; trade push notifications are opt-in.

### T-2 — fictional career contribution settlement

**Recommendation:** reserve the contribution above the standard $10,000 when
the player accepts the final lobby configuration. Reserved funds are
unavailable to other matches and the player cannot accept without sufficient
available fictional career balance. Restore the reservation after pre-start
cancellation, normal inactivity expiry, administrative invalidation, or an
all-player tied result. A decisive winner recovers their reservation and earns
`max(0, final gross wealth - starting cash)`; a winner never receives negative
profit. Nonwinners forfeit only their reserved contribution and receive no
profit. Losing contributions are retired, not transferred to winners.

When multiple players tie for first while others rank below them, each tied
winner independently recovers their reservation and receives their own
nonnegative profit; lower-ranked players follow the nonwinner rule.

### T-3 — Elo and suspicious activity

**Recommendation:** use the shared normalized pairwise placement Elo captured
at match start, partitioned by preset and victory condition, with deterministic
zero-sum rounding. Career wealth and tier never affect rating. Integrity
signals create private auditable review flags only; they do not silently alter
legal moves, settlement, ratings, or public labels. Administrative correction
uses the platform compensating-action process.

### T-4 — private information after the game

**Recommendation:** never reveal exact private material inventories, retention
priorities, unused action cards, or concealed drafts, including after final
settlement. Results may show already-public events plus cash, total gross
wealth, aggregate asset/material value, towns, routes, facilities, and cards
played. Gross wealth may permit bounded inference, but the API must not expose
the hidden components used to make that inference exact.

### T-5 — pinned-version retention and schema migration

**Recommendation:** every match pins immutable rules, configuration, map, and
rounding versions. Storage migrations may change representation only and must
prove that materialized state, committed events, actual-expenditure ledgers,
and hidden-information boundaries are unchanged. Active matches retain their
pinned artifacts indefinitely. Completed match artifacts follow the approved
configurable retention ceiling while lifetime aggregate records survive.
Unsupported clients must update; the server never upgrades an active match's
gameplay in place.

## Result if accepted

Acceptance closes the remaining gameplay decisions needed before Busted,
Frustration, Word Slide, and Transport receive independent authoritative Go
adapters. Implementation would then proceed in this order:

1. move these decisions into controlling game specifications and the decision
   registry;
2. harden the legacy Word Slide posting validator/version boundary;
3. align Busted review timing without changing scoring or odds;
4. add shared Elo golden fixtures for ordinary and resignation team results;
5. define Transport reservation/privacy/version golden fixtures;
6. begin the independent server adapters under roadmap item 2.
