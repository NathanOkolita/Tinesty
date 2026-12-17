import type { CSSProperties } from "react";

const OWNERSHIP_PATTERNS = [
  "none",
  "repeating-linear-gradient(135deg, transparent 0 4px, rgba(255,255,255,0.42) 4px 6px)",
  "repeating-linear-gradient(45deg, transparent 0 4px, rgba(255,255,255,0.42) 4px 6px)",
  "radial-gradient(circle at center, rgba(255,255,255,0.58) 0 1.5px, transparent 1.8px)",
] as const;

const OWNERSHIP_PATTERN_NAMES = ["solid", "forward stripes", "backward stripes", "dots"] as const;

export function transportOwnershipPattern(playerIndex: number): Readonly<{
  name: string;
  style: CSSProperties;
}> {
  if (!Number.isInteger(playerIndex) || playerIndex < 0) throw new Error("Transport player index is invalid");
  const patternIndex = playerIndex % OWNERSHIP_PATTERNS.length;
  return {
    name: OWNERSHIP_PATTERN_NAMES[patternIndex]!,
    style: {
      backgroundImage: OWNERSHIP_PATTERNS[patternIndex],
      backgroundSize: patternIndex === 3 ? "6px 6px" : undefined,
    },
  };
}
