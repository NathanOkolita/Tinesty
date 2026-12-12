import assert from "node:assert/strict";
import test from "node:test";
import { localGameLeavePrompt } from "./localGameLeave.ts";

test("local games explain whether leaving is safely resumable", () => {
  assert.equal(localGameLeavePrompt(false), "Leave this game? You can resume it later.");
  assert.equal(localGameLeavePrompt(true), "Leave this game? The latest progress could not be saved.");
});
