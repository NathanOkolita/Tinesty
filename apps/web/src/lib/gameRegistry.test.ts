import assert from "node:assert/strict";
import test from "node:test";
import { GAME_REGISTRY, getGame, getGameForPath } from "./gameRegistry.ts";

test("registry contains the six approved launch games in library order", () => {
  assert.deepEqual(
    GAME_REGISTRY.map(({ id }) => id),
    [
      "word-slide",
      "investment-dynasty",
      "high-roller",
      "transport-tinesty",
      "run-down",
      "frustration",
    ],
  );
});

test("existing playable route and identifier values remain compatible", () => {
  assert.equal(getGame("word-slide")?.route.href, "/game");
  assert.equal(
    getGame("investment-dynasty")?.route.href,
    "/games/investment-dynasty",
  );
  assert.equal(getGame("high-roller")?.route.href, "/games/high-roller");
  assert.equal(
    getGame("transport-tinesty")?.route.href,
    "/games/transport-tinesty",
  );
  assert.equal(getGame("run-down")?.route.href, "/games/run-down");
  assert.equal(getGame("frustration")?.route.href, "/games/frustration");
});

test("each approved launch game now has an honest local route", () => {
  assert.equal(GAME_REGISTRY.every(({ route }) => Boolean(route.href)), true);
});

test("registry identifies every locally playable preview", () => {
  assert.equal(getGame("transport-tinesty")?.availability, "playable-preview");
  assert.deepEqual(
    GAME_REGISTRY.filter(({ availability }) => availability === "playable-preview").map(({ id }) => id),
    ["investment-dynasty", "high-roller", "transport-tinesty", "run-down", "frustration"],
  );
});

test("path lookup recognizes existing game subroutes", () => {
  assert.equal(getGameForPath("/game/lightning")?.id, "word-slide");
  assert.equal(
    getGameForPath("/games/investment-dynasty")?.id,
    "investment-dynasty",
  );
  assert.equal(getGameForPath("/settings"), undefined);
});
