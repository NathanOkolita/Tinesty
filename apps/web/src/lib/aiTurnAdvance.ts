"use client";

import { useCallback, useEffect, useRef } from "react";

export type AiTurnGate = Readonly<{
  claim: (turnKey: string) => boolean;
}>;

/** Allows one advancement for a stable turn key, regardless of timer/tap races. */
export function createAiTurnGate(): AiTurnGate {
  let claimedKey: string | null = null;
  return {
    claim(turnKey) {
      if (!turnKey || claimedKey === turnKey) return false;
      claimedKey = turnKey;
      return true;
    },
  };
}

export function useAiTurnAdvance({
  enabled,
  turnKey,
  delayMs,
  onAdvance,
}: {
  enabled: boolean;
  turnKey: string;
  delayMs: number;
  onAdvance: () => void;
}) {
  const gate = useRef<AiTurnGate | null>(null);
  if (gate.current == null) gate.current = createAiTurnGate();
  const advance = useCallback(() => {
    if (!enabled || !gate.current!.claim(turnKey)) return;
    onAdvance();
  }, [enabled, onAdvance, turnKey]);

  useEffect(() => {
    if (!enabled) return;
    const timer = window.setTimeout(advance, delayMs);
    return () => window.clearTimeout(timer);
  }, [advance, delayMs, enabled]);

  return advance;
}
