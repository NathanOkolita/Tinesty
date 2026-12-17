import assert from "node:assert/strict";
import test from "node:test";
import { PLATFORM_NAVIGATION, PRIMARY_NAVIGATION } from "./platformNavigation.ts";

test("primary navigation follows the permanent bottom-bar order", () => {
  assert.deepEqual(
    PRIMARY_NAVIGATION.map(({ label }) => label),
    ["Home", "Matches", "Friends", "Awards", "Settings"],
  );
  assert.equal(PRIMARY_NAVIGATION[0]?.icon, "games");
  assert.equal(PRIMARY_NAVIGATION[0]?.href, "/");
});

test("platform navigation follows the approved shared-app order", () => {
  assert.deepEqual(
    PLATFORM_NAVIGATION.map(({ label }) => label),
    ["Matches", "Friends", "Trophies", "Settings"],
  );
});

test("platform navigation routes are unique and preserve existing trophy route", () => {
  const routes = PLATFORM_NAVIGATION.map(({ href }) => href);
  assert.equal(new Set(routes).size, routes.length);
  assert.ok(routes.includes("/leaderboard"));
});

test("platform navigation exposes an accessible label and icon for every item", () => {
  for (const item of PLATFORM_NAVIGATION) {
    assert.ok(item.label.length > 0);
    assert.ok(item.icon.length > 0);
    assert.match(item.href, /^\//);
  }
});
