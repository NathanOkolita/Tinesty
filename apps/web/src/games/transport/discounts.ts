import type { TransportSetupState } from "./domain.ts";

/**
 * Construction Subsidy halves only the qualifying fictional cash expense for
 * each active card. The approved catalog tops out at three simultaneous cards,
 * and all currently qualifying prices divide cleanly at that depth.
 */
export function transportSubsidizedCashCost(
  state: Pick<TransportSetupState, "constructionSubsidies">,
  playerId: string,
  ordinaryCashCostCents: number,
): number {
  const active = state.constructionSubsidies.filter((subsidy) => subsidy.playerId === playerId).length;
  return ordinaryCashCostCents / (2 ** active);
}
