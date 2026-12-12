import assert from "node:assert/strict";
import test from "node:test";
import { requiresLocalHumanHandoff } from "./localHumanPlayers.ts";

test("never asks a single local human to confirm their own identity", () => {
  assert.equal(requiresLocalHumanHandoff({
    humanPlayerCount: 1,
    activePlayerIsHuman: true,
    acknowledged: false,
  }), false);
});

test("protects private state when multiple local humans pass the device", () => {
  assert.equal(requiresLocalHumanHandoff({
    humanPlayerCount: 2,
    activePlayerIsHuman: true,
    acknowledged: false,
  }), true);
  assert.equal(requiresLocalHumanHandoff({
    humanPlayerCount: 2,
    activePlayerIsHuman: true,
    acknowledged: true,
  }), false);
});

test("does not show human handoff confirmation for a computer turn", () => {
  assert.equal(requiresLocalHumanHandoff({
    humanPlayerCount: 4,
    activePlayerIsHuman: false,
    acknowledged: false,
  }), false);
});
