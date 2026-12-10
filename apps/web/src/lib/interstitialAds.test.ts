import assert from "node:assert/strict";
import test from "node:test";
import { completedGameShouldShowInterstitial } from "./interstitialAds.ts";

test("schedules an interstitial after every second completed game", () => {
  const start = new Date("2026-09-11T12:00:00");
  const first = completedGameShouldShowInterstitial(null, start);
  assert.equal(first.show, false);
  const second = completedGameShouldShowInterstitial(JSON.stringify(first.state), start);
  assert.equal(second.show, true);
  const third = completedGameShouldShowInterstitial(JSON.stringify(second.state), new Date(start.getTime() + 6 * 60_000));
  assert.equal(third.show, false);
  const fourth = completedGameShouldShowInterstitial(JSON.stringify(third.state), new Date(start.getTime() + 6 * 60_000));
  assert.equal(fourth.show, true);
});

test("limits interstitials to four per day", () => {
  const now = new Date("2026-09-11T12:00:00");
  const result = completedGameShouldShowInterstitial(JSON.stringify({
    date: "2026-9-11", completedGames: 9, adsShown: 4, lastShownAt: 0,
  }), now);
  assert.equal(result.show, false);
});

