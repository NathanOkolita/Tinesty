import assert from "node:assert/strict";
import test from "node:test";
import { runDownRankIsPlayable, runDownViewerStage, type OnlineRunDownView } from "./onlineRunDown.ts";

const tile = (rank: string) => ({ id: rank, deck: 1, color: "violet" as const, rank });
const view: OnlineRunDownView = { rulesVersion: "run-down-online-1", phase: "playing", players: [{ playerId: "p", displayName: "Brave Bear", setupConfirmed: true, setupCount: 0, handCount: 0, faceDownCount: 3, faceUp: [] }], drawPileCount: 0, pile: [tile("K")], clearedCount: 0, currentPlayerId: "p", turnNumber: 1 };

test("online Run Down derives hidden stage without receiving hidden identities", () => {
  assert.equal(runDownViewerStage(view, "p"), "face-down");
  assert.equal(JSON.stringify(view).includes("secret"), false);
});

test("online Run Down legal display follows reset and ordinary rank ordering", () => {
  assert.equal(runDownRankIsPlayable("A", view.pile), true);
  assert.equal(runDownRankIsPlayable("3", view.pile), false);
  assert.equal(runDownRankIsPlayable("2", view.pile), true);
  assert.equal(runDownRankIsPlayable("3", [tile("2")]), true);
});
