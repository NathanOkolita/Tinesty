const WORD_HAPTIC_MS = 45;

/** Give immediate tactile confirmation when gameplay accepts a new word. */
export function triggerWordHaptic(
  enabled = true,
  vibrate: ((duration: number) => unknown) | undefined =
    typeof navigator !== "undefined" && typeof navigator.vibrate === "function"
      ? navigator.vibrate.bind(navigator)
      : undefined,
): void {
  if (!enabled) return;
  vibrate?.(WORD_HAPTIC_MS);
}
