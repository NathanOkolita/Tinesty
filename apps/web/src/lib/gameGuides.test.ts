import assert from "node:assert/strict";
import test from "node:test";
import { GAME_GUIDES, searchGameGuides } from "./gameGuides.ts";

test("offline guides cover the current playable and local-preview games", () => {
  assert.deepEqual(
    GAME_GUIDES.map(({ gameId }) => gameId),
    ["word-slide", "investment-dynasty", "high-roller", "run-down", "frustration"],
  );
});

test("blank searches return every bundled guide", () => {
  assert.equal(searchGameGuides("   ").length, GAME_GUIDES.length);
});

test("guide search is case-insensitive across names, headings, and rules", () => {
  assert.deepEqual(searchGameGuides("ORTHOGONALLY").map(({ gameId }) => gameId), [
    "investment-dynasty",
  ]);
  assert.deepEqual(searchGameGuides("72 letters").map(({ gameId }) => gameId), [
    "word-slide",
  ]);
  assert.deepEqual(searchGameGuides("carry over").map(({ gameId }) => gameId), [
    "high-roller",
  ]);
  assert.deepEqual(searchGameGuides("hidden reserve").map(({ gameId }) => gameId), [
    "run-down",
  ]);
  assert.deepEqual(searchGameGuides("strictly lowest").map(({ gameId }) => gameId), [
    "frustration",
  ]);
});

test("all search terms must occur in the same guide", () => {
  assert.deepEqual(searchGameGuides("dynasty shareholder").map(({ gameId }) => gameId), [
    "investment-dynasty",
  ]);
  assert.deepEqual(searchGameGuides("waterfall shareholder"), []);
});
