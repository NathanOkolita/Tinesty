import type { TransportEvent, TransportSetupState } from "./domain.ts";
import { validateTransportRouteRecord } from "./routes.ts";

export type TransportFacilityDecommissionQuote = Readonly<{
  facilityId: string;
  sharedOperationalConnections: boolean;
  immediate: boolean;
  noticeRound: number | null;
  removalRound: number | null;
  recoveredCashCents: number;
  recoveredMaterials: Readonly<{ wood: number; stone: number; iron: number }>;
  available: boolean;
  unavailableReason: string | null;
}>;

type FacilityInvestmentEvent = Extract<TransportEvent, {
  type: "distribution-center-built" | "distribution-center-upgraded";
}>;

function facilityInvestments(state: TransportSetupState, facilityId: string): readonly FacilityInvestmentEvent[] {
  return state.events.filter((event): event is FacilityInvestmentEvent => (
    (event.type === "distribution-center-built" && event.facility.id === facilityId)
    || (event.type === "distribution-center-upgraded" && event.facilityId === facilityId)
  ));
}

export function transportFacilityRecovery(
  state: TransportSetupState,
  facilityId: string,
): Readonly<{ cashCents: number; materials: Readonly<{ wood: number; stone: number; iron: number }> }> {
  const investments = facilityInvestments(state, facilityId);
  const cash = investments.reduce((total, event) => total + event.cashCostCents, 0);
  const materials = investments.reduce((total, event) => ({
    wood: total.wood + event.woodCost,
    stone: total.stone + event.stoneCost,
    iron: total.iron + event.ironCost,
  }), { wood: 0, stone: 0, iron: 0 });
  return {
    cashCents: Math.floor(cash / 2),
    materials: {
      wood: Math.floor(materials.wood / 2),
      stone: Math.floor(materials.stone / 2),
      iron: Math.floor(materials.iron / 2),
    },
  };
}

export function transportFacilityDecommissionOptions(
  state: TransportSetupState,
  playerId: string,
): readonly TransportFacilityDecommissionQuote[] {
  const activeId = state.turnOrder[state.currentTurnIndex];
  if (state.status !== "playing" || activeId !== playerId) return [];
  return state.distributionCenters.flatMap((facility): TransportFacilityDecommissionQuote[] => {
    if (facility.ownerId !== playerId) return [];
    const recovery = transportFacilityRecovery(state, facility.id);
    const sharedOperationalConnections = state.routes.some((route) => route.status === "operational"
      && (route.origin?.id === facility.id || route.destination?.id === facility.id))
      || state.routes.find(({ id }) => id === facility.supportingRouteId)?.ownerId !== facility.ownerId;
    let unavailableReason: string | null = null;
    if (facility.decommissioning) unavailableReason = `Removal is already scheduled for round ${facility.decommissioning.removalRound}`;
    else if (state.turnAllowances.primaryActionUsed) unavailableReason = "The turn's primary action has already been used";
    return [{
      facilityId: facility.id,
      sharedOperationalConnections,
      immediate: !sharedOperationalConnections,
      noticeRound: sharedOperationalConnections ? state.roundNumber : null,
      removalRound: sharedOperationalConnections ? state.roundNumber + 3 : null,
      recoveredCashCents: recovery.cashCents,
      recoveredMaterials: recovery.materials,
      available: unavailableReason === null,
      unavailableReason,
    }];
  });
}

export function planTransportFacilityRemoval(
  state: TransportSetupState,
  facilityId: string,
): Readonly<{
  facility: TransportSetupState["distributionCenters"][number];
  routes: TransportSetupState["routes"];
  distributionCenters: TransportSetupState["distributionCenters"];
}> {
  const facility = state.distributionCenters.find(({ id }) => id === facilityId);
  if (!facility) throw new Error("That distribution center does not exist");
  const routes = state.routes.map((route) => route.origin?.id === facility.id || route.destination?.id === facility.id
    ? validateTransportRouteRecord({
      ...route,
      origin: null,
      destination: null,
      originConnectionCell: null,
      status: "fragment",
      assetValuePercent: 50,
    })
    : route);
  return {
    facility,
    routes,
    distributionCenters: state.distributionCenters.filter(({ id }) => id !== facility.id),
  };
}
