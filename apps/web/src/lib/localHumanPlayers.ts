export function requiresLocalHumanHandoff({
  humanPlayerCount,
  activePlayerIsHuman,
  acknowledged,
}: {
  humanPlayerCount: number;
  activePlayerIsHuman: boolean;
  acknowledged: boolean;
}): boolean {
  return humanPlayerCount > 1 && activePlayerIsHuman && !acknowledged;
}
