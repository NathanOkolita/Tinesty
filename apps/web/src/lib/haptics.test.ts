import assert from "node:assert/strict";
import test from "node:test";
import { triggerWordHaptic } from "./haptics.ts";

test("haptic preference suppresses or permits word feedback", () => {
  const durations: number[] = [];
  const vibrate = (duration: number) => durations.push(duration);
  triggerWordHaptic(false, vibrate);
  assert.deepEqual(durations, []);
  triggerWordHaptic(true, vibrate);
  assert.deepEqual(durations, [45]);
});
