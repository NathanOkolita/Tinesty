export type AiAnimationSpeed = 1 | 2 | 4 | "instant";

const AI_PRESENTATION_DELAYS: Readonly<Record<AiAnimationSpeed, number>> = {
  1: 900,
  2: 500,
  4: 250,
  instant: 0,
};

export function aiPresentationDelay(speed: AiAnimationSpeed): number {
  return AI_PRESENTATION_DELAYS[speed];
}
