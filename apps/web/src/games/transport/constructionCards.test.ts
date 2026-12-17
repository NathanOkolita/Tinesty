import assert from "node:assert/strict";
import test from "node:test";
import {
  assertTransportConstructionCardMayEndTurn,
  consumeTransportConstructionCardPlacements,
  createTransportConstructionCardDraft,
  transportConstructionCardPlacementLimit,
  validateTransportConstructionCardDraft,
} from "./constructionCards.ts";

test("Rapid and Major Construction expose exact independent placement limits", () => {
  assert.equal(transportConstructionCardPlacementLimit("rapid-construction-6-1"), 6);
  assert.equal(transportConstructionCardPlacementLimit("major-construction-9-4"), 9);
  assert.equal(transportConstructionCardPlacementLimit("railway-conversion-1"), null);
});

test("construction-card placements are bounded and preserve route completion", () => {
  let draft = createTransportConstructionCardDraft("rapid-construction-6-1", "fox", 4);
  draft = consumeTransportConstructionCardPlacements(draft, 2, false);
  assert.equal(draft.placementsUsed, 2);
  assert.equal(draft.completedOperationalRoute, false);
  draft = consumeTransportConstructionCardPlacements(draft, 4, true);
  assert.equal(draft.placementsUsed, 6);
  assert.equal(draft.completedOperationalRoute, true);
  assert.deepEqual(validateTransportConstructionCardDraft(JSON.parse(JSON.stringify(draft))), draft);
  assert.throws(() => consumeTransportConstructionCardPlacements(draft, 1, false), /enough placements/);
});

test("a played construction card blocks turn submission until its placements complete a route", () => {
  const draft = createTransportConstructionCardDraft("major-construction-9-1", "owl", 8);
  assert.throws(() => assertTransportConstructionCardMayEndTurn(draft), /Complete at least one/);
  assert.doesNotThrow(() => assertTransportConstructionCardMayEndTurn(
    consumeTransportConstructionCardPlacements(draft, 1, true),
  ));
  assert.doesNotThrow(() => assertTransportConstructionCardMayEndTurn(null));
});
