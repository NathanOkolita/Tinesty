export const WORD_MILESTONE_THRESHOLDS = [10, 20, 30, 40] as const;

export type MilestoneProgress = {
  level: number;
  newlyEarned: number;
};

/**
 * Advances milestones from the number of words currently on the board. The
 * previous level is never reduced, so crossing an earned threshold again does
 * not award more time.
 */
export function advanceWordMilestones(
  previousLevel: number,
  currentWordCount: number,
): MilestoneProgress {
  const reachedLevel = WORD_MILESTONE_THRESHOLDS.filter(
    (threshold) => currentWordCount >= threshold,
  ).length;
  const level = Math.max(previousLevel, reachedLevel);
  return { level, newlyEarned: level - previousLevel };
}
