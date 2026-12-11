import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_LOCAL_RETENTION,
  PRUNE_EXPIRED_GAMES_SQL,
  RESET_COMPLETED_GAMES_SQL,
  RESET_UNPROTECTED_PROFILES_SQL,
  parseLocalRetention,
  retentionCutoff,
} from "./localDataMaintenance.ts";

test("local retention defaults to 365 days and accepts approved options", () => {
  assert.equal(DEFAULT_LOCAL_RETENTION, 365);
  assert.equal(parseLocalRetention(null), 365);
  assert.equal(parseLocalRetention("30"), 30);
  assert.equal(parseLocalRetention("180"), 180);
  assert.equal(parseLocalRetention("unlimited"), "unlimited");
  assert.equal(parseLocalRetention("7"), 365);
});

test("automatic and manual cleanup target only non-active games", () => {
  assert.match(PRUNE_EXPIRED_GAMES_SQL, /status IN \('completed', 'abandoned'\)/);
  assert.match(PRUNE_EXPIRED_GAMES_SQL, /updated_at < \?/);
  assert.match(RESET_COMPLETED_GAMES_SQL, /status IN \('completed', 'abandoned'\)/);
  assert.doesNotMatch(RESET_COMPLETED_GAMES_SQL, /active/);
  assert.match(RESET_UNPROTECTED_PROFILES_SQL, /status = 'active'/);
  assert.match(RESET_UNPROTECTED_PROFILES_SQL, /statistics/);
});

test("retention cutoff is deterministic and unlimited never expires", () => {
  const now = new Date("2026-12-10T00:00:00.000Z");
  assert.equal(retentionCutoff(30, now), "2026-11-10T00:00:00.000Z");
  assert.equal(retentionCutoff("unlimited", now), null);
});
