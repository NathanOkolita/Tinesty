import assert from "node:assert/strict";
import test from "node:test";
import { routeDocumentTitle, routeLabel } from "./routePresentation.ts";

test("shared platform routes have meaningful labels and titles", () => {
  assert.equal(routeLabel("/"), "Game library");
  assert.equal(routeDocumentTitle("/"), "Tinesty");
  assert.equal(routeLabel("/rules"), "Rules and game guides");
  assert.equal(routeDocumentTitle("/settings"), "Settings | Tinesty");
});

test("game routes use player-facing names rather than compatibility paths", () => {
  assert.equal(routeDocumentTitle("/games/high-roller"), "Busted | Tinesty");
  assert.equal(
    routeDocumentTitle("/games/investment-dynasty"),
    "Investment Tinesty | Tinesty",
  );
  assert.equal(routeLabel("/game/lightning"), "Word Slide — Lightning");
});

test("unknown routes retain a safe application title", () => {
  assert.equal(routeLabel("/not-a-real-route"), "Tinesty");
  assert.equal(routeDocumentTitle("/not-a-real-route"), "Tinesty");
});
