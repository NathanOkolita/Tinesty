import {
  TRANSPORT_RULES,
  assertTransportRouteUnlocked,
  transportMaterialStorageFor,
  transportReservedTradeMaterials,
  validateTransportSetupState,
  type TransportSetupState,
} from "./domain.ts";
import {
  planTransportDismantling,
  resolveTransportMaterialOverflow,
} from "./recovery.ts";
import type { TransportCoordinate } from "./routes.ts";

/**
 * Recovers one ordinary cell or one complete declared bridge. Recovery remains
 * a construction primary action and can temporarily exceed the route-tile hand
 * cap; turn submission enforces that cap.
 */
export function dismantleTransportInfrastructure(
  state: TransportSetupState,
  playerId: string,
  routeId: string,
  cells: readonly TransportCoordinate[],
): TransportSetupState {
  assertTransportRouteUnlocked(state, routeId);
  const plan = planTransportDismantling(state, playerId, routeId, cells, state.events.length + 1);
  const player = state.players.find(({ id }) => id === playerId)!;
  const materialStorage = transportMaterialStorageFor(playerId, plan.routes, state.distributionCenters);
  const recoveredMaterials = {
    wood: player.materials.wood + plan.quote.materials.wood,
    stone: player.materials.stone + plan.quote.materials.stone,
    iron: player.materials.iron + plan.quote.materials.iron,
  };
  const overflow = resolveTransportMaterialOverflow(
    recoveredMaterials,
    Math.max(0, materialStorage - transportReservedTradeMaterials(state, playerId)),
  );
  const overflowUnits = overflow.overflowSold.wood + overflow.overflowSold.stone + overflow.overflowSold.iron;
  const overflowCashCents = overflowUnits * TRANSPORT_RULES.materialOverflowSaleCents;
  return validateTransportSetupState({
    ...state,
    players: state.players.map((candidate) => candidate.id === playerId ? {
      ...candidate,
      cashCents: candidate.cashCents + plan.quote.cashCents + overflowCashCents,
      routeTiles: candidate.routeTiles + plan.quote.routeTiles,
      materials: overflow.materials,
      materialStorage,
    } : candidate),
    routes: plan.routes,
    crossings: plan.crossings,
    cellModes: plan.cellModes,
    cellLevels: plan.cellLevels,
    protectedCells: plan.protectedCells,
    turnAllowances: {
      ...state.turnAllowances,
      primaryActionUsed: true,
      constructionPlacements: state.turnAllowances.constructionPlacements + plan.quote.placementAllowances,
    },
    events: [...state.events, {
      type: "route-structure-dismantled",
      playerId,
      turnNumber: state.turnNumber,
      routeId,
      cells: plan.quote.cells,
      recoveredRouteTiles: plan.quote.routeTiles,
      placementAllowanceCost: plan.quote.placementAllowances,
      recoveredCashCents: plan.quote.cashCents,
      recoveredMaterials: plan.quote.materials,
      overflowSold: overflow.overflowSold,
      overflowCashCents,
    }],
  });
}
