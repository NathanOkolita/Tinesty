import {
  TRANSPORT_RULES,
  assertTransportFacilityUnlocked,
  transportMaterialStorageFor,
  transportReservedTradeMaterials,
  validateTransportSetupState,
  type TransportSetupState,
} from "./domain.ts";
import {
  planTransportFacilityRemoval,
  transportFacilityDecommissionOptions,
} from "./facilityDecommissioning.ts";
import { resolveTransportMaterialOverflow } from "./recovery.ts";

export function decommissionTransportFacility(
  state: TransportSetupState,
  playerId: string,
  facilityId: string,
): TransportSetupState {
  assertTransportFacilityUnlocked(state, facilityId);
  const quote = transportFacilityDecommissionOptions(state, playerId).find((candidate) => candidate.facilityId === facilityId);
  if (!quote) throw new Error("That distribution center is not eligible for removal");
  if (!quote.available) throw new Error(quote.unavailableReason ?? "That distribution center cannot be removed");
  if (!quote.immediate) {
    const noticeRound = quote.noticeRound!;
    const removalRound = quote.removalRound!;
    return validateTransportSetupState({
      ...state,
      distributionCenters: state.distributionCenters.map((facility) => facility.id === facilityId
        ? { ...facility, decommissioning: { noticeRound, removalRound } }
        : facility),
      turnAllowances: { ...state.turnAllowances, primaryActionUsed: true },
      events: [...state.events, {
        type: "distribution-center-decommissioning-started",
        playerId,
        turnNumber: state.turnNumber,
        facilityId,
        noticeRound,
        removalRound,
      }],
    });
  }
  const plan = planTransportFacilityRemoval(state, facilityId);
  const owner = state.players.find(({ id }) => id === plan.facility.ownerId)!;
  const materialStorage = transportMaterialStorageFor(owner.id, plan.routes, plan.distributionCenters);
  const overflow = resolveTransportMaterialOverflow({
    wood: owner.materials.wood + quote.recoveredMaterials.wood,
    stone: owner.materials.stone + quote.recoveredMaterials.stone,
    iron: owner.materials.iron + quote.recoveredMaterials.iron,
  }, Math.max(0, materialStorage - transportReservedTradeMaterials(state, owner.id)));
  const overflowUnits = overflow.overflowSold.wood + overflow.overflowSold.stone + overflow.overflowSold.iron;
  const overflowCashCents = overflowUnits * TRANSPORT_RULES.materialOverflowSaleCents;
  return validateTransportSetupState({
    ...state,
    players: state.players.map((player) => player.id === owner.id ? {
      ...player,
      cashCents: player.cashCents + quote.recoveredCashCents + overflowCashCents,
      materials: overflow.materials,
      materialStorage,
    } : player),
    routes: plan.routes,
    distributionCenters: plan.distributionCenters,
    turnAllowances: { ...state.turnAllowances, primaryActionUsed: true },
    events: [...state.events, {
      type: "distribution-center-removed",
      playerId,
      turnNumber: state.turnNumber,
      facilityId,
      facilityOwnerId: owner.id,
      reason: "immediate",
      recoveredCashCents: quote.recoveredCashCents,
      recoveredMaterials: quote.recoveredMaterials,
      overflowSold: overflow.overflowSold,
      overflowCashCents,
    }],
  });
}
