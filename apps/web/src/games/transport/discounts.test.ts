import assert from "node:assert/strict";
import test from "node:test";
import { transportSubsidizedCashCost } from "./discounts.ts";
import type { TransportConstructionSubsidy } from "./domain.ts";

const subsidy = (index: number): TransportConstructionSubsidy => ({
  cardId: `construction-subsidy-${index}-1` as TransportConstructionSubsidy["cardId"],
  playerId: "fox",
  turnsRemaining: index as 1 | 2 | 3,
});

test("Construction Subsidy stacks multiplicatively without discounting another player's costs", () => {
  const ordinaryCashCostCents = 800_000;
  assert.equal(transportSubsidizedCashCost({ constructionSubsidies: [] }, "fox", ordinaryCashCostCents), 800_000);
  assert.equal(transportSubsidizedCashCost({ constructionSubsidies: [subsidy(1)] }, "fox", ordinaryCashCostCents), 400_000);
  assert.equal(transportSubsidizedCashCost({ constructionSubsidies: [subsidy(1), subsidy(2)] }, "fox", ordinaryCashCostCents), 200_000);
  assert.equal(transportSubsidizedCashCost({ constructionSubsidies: [subsidy(1), subsidy(2), subsidy(3)] }, "fox", ordinaryCashCostCents), 100_000);
  assert.equal(transportSubsidizedCashCost({ constructionSubsidies: [subsidy(1)] }, "owl", ordinaryCashCostCents), 800_000);
});
