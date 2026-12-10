const WORD_HAPTIC_MS = 45;

/** Give immediate tactile confirmation when gameplay accepts a new word. */
export function triggerWordHaptic(): void {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") {
    return;
  }

  navigator.vibrate(WORD_HAPTIC_MS);
}
