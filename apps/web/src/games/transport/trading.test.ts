import assert from "node:assert/strict";
import test from "node:test";
import {
  acceptTransportTradeOffer,
  buyTransportMaterials,
  createTransportMatchConfig,
  createTransportSetup,
  createTransportTradeOffer,
  currentTransportPlayer,
  endTransportTurn,
  modifyTransportTradeOffer,
  selectTransportStartingVillage,
  validateTransportSetupState,
  withdrawTransportTradeOffer,
  type TransportSetupState,
  type TransportTradeBundle,
} from "./domain.ts";
import { getTransportCandidateMap } from "./maps.ts";
import { calculateTransportPlayerScore } from "./scoring.ts";

const empty: TransportTradeBundle = { cashCents: 0, wood: 0, stone: 0, iron: 0 };

function playingState(): TransportSetupState {
  let state = createTransportSetup(
    createTransportMatchConfig({ playerCount: 2, preset: "merchant", victory: "wealth", density: "sparse", roundCap: 15 }),
    getTransportCandidateMap("inland-plains-sparse")!,
    [{ id: "fox", name: "Brave Fox", kind: "human" }, { id: "owl", name: "Calm Owl", kind: "human" }],
    27,
  );
  for (let index = 0; index < state.selectionOrder.length; index += 1) {
    state = selectTransportStartingVillage(state, state.selectionOrder[index]!, state.map.towns[index]!.id);
  }
  return state;
}

test("local public trade reserves assets, settles atomically, and replays strictly", () => {
  let state = playingState();
  const owner = currentTransportPlayer(state)!;
  state = buyTransportMaterials(state, owner.id, "wood", 3);
  const scoreBeforeOffer = calculateTransportPlayerScore(state, owner.id);
  state = createTransportTradeOffer(state, owner.id, {
    give: { ...empty, cashCents: 10_000, wood: 2 },
    want: { ...empty, stone: 1 },
  });
  const offer = state.tradeOffers[0]!;
  assert.equal(state.players.find(({ id }) => id === owner.id)!.cashCents, owner.cashCents - 3 * 25_000 - 10_000);
  assert.equal(state.players.find(({ id }) => id === owner.id)!.materials.wood, 1);
  assert.deepEqual(calculateTransportPlayerScore(state, owner.id), scoreBeforeOffer);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);

  state = endTransportTurn(state, owner.id);
  const acceptor = currentTransportPlayer(state)!;
  state = buyTransportMaterials(state, acceptor.id, "stone", 1);
  state = acceptTransportTradeOffer(state, acceptor.id, offer.id, offer.version);
  assert.deepEqual(state.tradeOffers, []);
  assert.equal(state.players.find(({ id }) => id === owner.id)!.materials.stone, 1);
  assert.equal(state.players.find(({ id }) => id === acceptor.id)!.materials.wood, 2);
  assert.equal(state.players.find(({ id }) => id === acceptor.id)!.cashCents, acceptor.cashCents - 25_000 + 10_000);
  assert.throws(() => acceptTransportTradeOffer(state, acceptor.id, offer.id, offer.version), /no longer current/);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
});

test("trade modification versions terms and withdrawal releases exact escrow", () => {
  let state = playingState();
  const player = currentTransportPlayer(state)!;
  state = buyTransportMaterials(state, player.id, "wood", 4);
  state = createTransportTradeOffer(state, player.id, {
    give: { ...empty, wood: 2 }, want: { ...empty, cashCents: 20_000 },
  });
  const original = state.tradeOffers[0]!;
  state = modifyTransportTradeOffer(state, player.id, original.id, {
    give: { ...empty, wood: 3 }, want: { ...empty, cashCents: 30_000 },
  });
  assert.equal(state.tradeOffers[0]!.version, 2);
  assert.equal(state.players.find(({ id }) => id === player.id)!.materials.wood, 1);
  state = withdrawTransportTradeOffer(state, player.id, original.id);
  assert.deepEqual(state.tradeOffers, []);
  assert.equal(state.players.find(({ id }) => id === player.id)!.materials.wood, 4);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
});

test("trade limits, no-gift terms, storage escrow, and stale acceptance fail closed", () => {
  let state = playingState();
  const owner = currentTransportPlayer(state)!;
  assert.throws(() => createTransportTradeOffer(state, owner.id, {
    give: { ...empty, cashCents: 100 }, want: empty,
  }), /both directions/);
  state = buyTransportMaterials(state, owner.id, "wood", 24);
  for (let index = 0; index < 3; index += 1) state = createTransportTradeOffer(state, owner.id, {
    give: { ...empty, wood: 1 }, want: { ...empty, cashCents: 100 + index },
  });
  assert.throws(() => createTransportTradeOffer(state, owner.id, {
    give: { ...empty, wood: 1 }, want: { ...empty, cashCents: 500 },
  }), /at most three/);
  const first = state.tradeOffers[0]!;
  state = modifyTransportTradeOffer(state, owner.id, first.id, {
    give: { ...empty, wood: 2 }, want: { ...empty, cashCents: 200 },
  });
  state = endTransportTurn(state, owner.id);
  state = endTransportTurn(state, currentTransportPlayer(state)!.id);
  assert.throws(() => buyTransportMaterials(state, owner.id, "stone", 1), /storage/);
  state = endTransportTurn(state, owner.id);
  assert.throws(() => acceptTransportTradeOffer(state, currentTransportPlayer(state)!.id, first.id, 1), /no longer current/);
});

test("unaccepted local offers release escrow before final scoring", () => {
  let state = playingState();
  const owner = currentTransportPlayer(state)!;
  const startingCash = owner.cashCents;
  state = createTransportTradeOffer(state, owner.id, {
    give: { ...empty, cashCents: 50_000 }, want: { ...empty, iron: 1 },
  });
  while (state.status === "playing") state = endTransportTurn(state, currentTransportPlayer(state)!.id);
  assert.deepEqual(state.tradeOffers, []);
  assert.equal(state.players.find(({ id }) => id === owner.id)!.cashCents, startingCash);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
});
