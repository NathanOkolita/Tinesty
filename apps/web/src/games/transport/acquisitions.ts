import {
  TRANSPORT_PRESET_FEATURES,
  TRANSPORT_RULES,
  transportMaterialStorageFor,
  validateTransportSetupState,
  type TransportDistributionCenter,
  type TransportSetupPlayer,
  type TransportSetupState,
} from "./domain.ts";
import { getTransportActionCard, type TransportActionCardInstanceId } from "./cards.ts";
import { transportConnectedTownIds, transportRouteAssetValueCents } from "./scoring.ts";
import type { TransportRouteRecord } from "./routes.ts";
import { resolveTransportMaterialOverflow } from "./recovery.ts";

export type TransportAcquisitionMode = "ordinary" | "hostile-card" | "corporate-card";
export type TransportAcquisitionTarget = "route" | "facility";

export type TransportAcquisitionFoothold = Readonly<
  | { kind: "town"; id: string }
  | { kind: "facility"; id: string }
>;

export type TransportAcquisitionContext = Readonly<{
  ordinaryAcquisitionUsedBy: ReadonlySet<string>;
  lockedRouteIds: ReadonlySet<string>;
  lockedFacilityIds: ReadonlySet<string>;
  immuneRouteIds: ReadonlySet<string>;
  immuneFacilityIds: ReadonlySet<string>;
}>;

export type TransportRouteAcquisitionQuote = Readonly<{
  target: "route";
  mode: TransportAcquisitionMode;
  attackerId: string;
  defenderId: string;
  routeId: string;
  cardId: TransportActionCardInstanceId | null;
  foothold: TransportAcquisitionFoothold | null;
  priceCents: number;
  eligible: boolean;
  unavailableReasons: readonly string[];
}>;

export type TransportFacilityAcquisitionQuote = Readonly<{
  target: "facility";
  mode: "corporate-card";
  attackerId: string;
  defenderId: string;
  facilityId: string;
  cardId: TransportActionCardInstanceId | null;
  priceCents: 0;
  eligible: boolean;
  unavailableReasons: readonly string[];
}>;

export type TransportAcquisitionQuote = TransportRouteAcquisitionQuote | TransportFacilityAcquisitionQuote;

export type TransportAcquisitionTransfer = Readonly<{
  players: readonly TransportSetupPlayer[];
  routes: readonly TransportRouteRecord[];
  distributionCenters: readonly TransportDistributionCenter[];
  protectedCells: TransportSetupState["protectedCells"];
}>;

export const EMPTY_TRANSPORT_ACQUISITION_CONTEXT: TransportAcquisitionContext = {
  ordinaryAcquisitionUsedBy: new Set(),
  lockedRouteIds: new Set(),
  lockedFacilityIds: new Set(),
  immuneRouteIds: new Set(),
  immuneFacilityIds: new Set(),
};

export function transportAcquisitionContextFromState(state: TransportSetupState): TransportAcquisitionContext {
  const pendingAcquisitions = state.pendingHostileActions.filter((action) => action.category === "acquisition");
  const activeImmunities = state.acquisitionImmunities.filter(({ expiresAfterRound }) => expiresAfterRound >= state.roundNumber);
  return {
    ordinaryAcquisitionUsedBy: new Set(state.ordinaryAcquisitionPlayerIds),
    lockedRouteIds: new Set(pendingAcquisitions.filter(({ target }) => target === "route").map(({ targetId }) => targetId)),
    lockedFacilityIds: new Set(pendingAcquisitions.filter(({ target }) => target === "facility").map(({ targetId }) => targetId)),
    immuneRouteIds: new Set(activeImmunities.filter(({ target }) => target === "route").map(({ targetId }) => targetId)),
    immuneFacilityIds: new Set(activeImmunities.filter(({ target }) => target === "facility").map(({ targetId }) => targetId)),
  };
}

function cardInstanceFor(
  state: TransportSetupState,
  playerId: string,
  definitionId: "hostile-takeover" | "corporate-takeover",
): TransportActionCardInstanceId | null {
  const player = state.players.find(({ id }) => id === playerId);
  return player?.actionCards.find(({ cardId, drawnTurn }) => getTransportActionCard(cardId)?.id === definitionId
    && drawnTurn < state.turnNumber)?.cardId ?? null;
}

function routeFoothold(
  state: TransportSetupState,
  attackerId: string,
  route: TransportRouteRecord,
): TransportAcquisitionFoothold | null {
  const connectedTowns = new Set(transportConnectedTownIds(state, attackerId));
  for (const endpoint of [route.origin, route.destination]) {
    if (endpoint?.kind === "town" && connectedTowns.has(endpoint.id)) return { kind: "town", id: endpoint.id };
  }
  const facility = state.distributionCenters.find(({ ownerId, supportingRouteId }) => ownerId === attackerId
    && supportingRouteId === route.id);
  return facility ? { kind: "facility", id: facility.id } : null;
}

function routeFullyProtected(state: TransportSetupState, route: TransportRouteRecord): boolean {
  return route.cells.length > 0 && route.cells.every((cell) => state.protectedCells.some((record) => record.routeId === route.id
    && record.cell.x === cell.x && record.cell.y === cell.y));
}

function defenderFinishedFinalRegularTurn(state: TransportSetupState, defenderId: string): boolean {
  if (!state.endgame) return false;
  const seatIndex = state.turnOrder.indexOf(defenderId);
  if (seatIndex < 0) return false;
  const finalTurnNumber = (state.endgame.finalRound - 1) * state.turnOrder.length + seatIndex + 1;
  return state.events.some((event) => event.type === "turn-ended"
    && event.playerId === defenderId
    && event.turnNumber === finalTurnNumber);
}

export function quoteTransportRouteAcquisitions(
  state: TransportSetupState,
  attackerId: string,
  mode: TransportAcquisitionMode,
  context: TransportAcquisitionContext = EMPTY_TRANSPORT_ACQUISITION_CONTEXT,
): readonly TransportRouteAcquisitionQuote[] {
  const attacker = state.players.find(({ id }) => id === attackerId);
  if (!attacker) throw new Error("Transport acquisition attacker does not exist");
  const cardId = mode === "ordinary" ? null : cardInstanceFor(state, attackerId,
    mode === "hostile-card" ? "hostile-takeover" : "corporate-takeover");
  return state.routes.filter(({ ownerId }) => ownerId !== attackerId).map((route) => {
    const defender = state.players.find(({ id }) => id === route.ownerId);
    const foothold = routeFoothold(state, attackerId, route);
    const priceCents = mode === "ordinary" ? transportRouteAssetValueCents(state, route.id) * 4 : 0;
    const reasons: string[] = [];
    if (!defender) reasons.push("The route owner is no longer active");
    if (!TRANSPORT_PRESET_FEATURES[state.config.preset].hostileActions) reasons.push("This preset does not use acquisitions");
    if (state.status !== "playing") reasons.push("Acquisitions require an active match");
    if (route.status !== "operational") reasons.push("Only completed routes may be acquired");
    if (!foothold) reasons.push("No shared town or eligible distribution-center foothold");
    if (context.lockedRouteIds.has(route.id)) reasons.push("This route is already locked by a pending action");
    if (context.immuneRouteIds.has(route.id)) reasons.push("This route has acquisition immunity");
    if (state.legalProtections.some(({ playerId }) => playerId === route.ownerId)) reasons.push("The owner has active Legal Protection");
    if (routeFullyProtected(state, route) && mode !== "corporate-card") reasons.push("The whole route is protected");
    if (mode === "ordinary") {
      if (state.turnOrder[state.currentTurnIndex] !== attackerId) reasons.push("Ordinary acquisition must begin on the attacker's turn");
      if (state.turnAllowances.primaryActionUsed) reasons.push("The primary action is already used");
      if (context.ordinaryAcquisitionUsedBy.has(attackerId)) reasons.push("The once-per-match ordinary acquisition was already used");
      if (attacker.cashCents < priceCents) reasons.push("Not enough cash to reserve the fixed acquisition price");
    } else {
      if (!cardId) reasons.push(`No eligible ${mode === "hostile-card" ? "Hostile" : "Corporate"} Takeover card`);
      if (state.turnAllowances.regularActionCardPlayed) reasons.push("A regular action card was already played this turn");
      if (route.cells.length > 9) reasons.push("Takeover cards are limited to nine occupied grid cells");
      if (defenderFinishedFinalRegularTurn(state, route.ownerId)) reasons.push("The owner already finished their final regular turn");
    }
    return {
      target: "route",
      mode,
      attackerId,
      defenderId: route.ownerId,
      routeId: route.id,
      cardId,
      foothold,
      priceCents,
      eligible: reasons.length === 0,
      unavailableReasons: reasons,
    };
  });
}

export function quoteTransportFacilityAcquisitions(
  state: TransportSetupState,
  attackerId: string,
  context: TransportAcquisitionContext = EMPTY_TRANSPORT_ACQUISITION_CONTEXT,
): readonly TransportFacilityAcquisitionQuote[] {
  const attacker = state.players.find(({ id }) => id === attackerId);
  if (!attacker) throw new Error("Transport acquisition attacker does not exist");
  const cardId = cardInstanceFor(state, attackerId, "corporate-takeover");
  return state.distributionCenters.filter(({ ownerId }) => ownerId !== attackerId).map((facility) => {
    const supportingRoute = state.routes.find(({ id }) => id === facility.supportingRouteId);
    const directRoute = state.routes.some((route) => route.ownerId === attackerId && route.status === "operational"
      && [route.origin, route.destination].some((endpoint) => endpoint?.kind === "dc" && endpoint.id === facility.id));
    const reasons: string[] = [];
    if (!TRANSPORT_PRESET_FEATURES[state.config.preset].hostileActions) reasons.push("This preset does not use acquisitions");
    if (state.status !== "playing") reasons.push("Acquisitions require an active match");
    if (!supportingRoute || supportingRoute.status !== "operational") reasons.push("The facility has no completed supporting route");
    if (!directRoute) reasons.push("A completed direct route into the facility is required");
    if (!cardId) reasons.push("No eligible Corporate Takeover card");
    if (state.turnAllowances.regularActionCardPlayed) reasons.push("A regular action card was already played this turn");
    if (defenderFinishedFinalRegularTurn(state, facility.ownerId)) reasons.push("The owner already finished their final regular turn");
    if (context.lockedFacilityIds.has(facility.id)) reasons.push("This facility is already locked by a pending action");
    if (context.immuneFacilityIds.has(facility.id)) reasons.push("This facility has acquisition immunity");
    if (state.legalProtections.some(({ playerId }) => playerId === facility.ownerId)) reasons.push("The owner has active Legal Protection");
    return {
      target: "facility",
      mode: "corporate-card",
      attackerId,
      defenderId: facility.ownerId,
      facilityId: facility.id,
      cardId,
      priceCents: 0,
      eligible: reasons.length === 0,
      unavailableReasons: reasons,
    };
  });
}

/**
 * Applies only the approved atomic ownership consequences. The command/event
 * layer is responsible for locking, defense timing, cash reservation, and
 * strict replay before this transfer is committed.
 */
export function planTransportAcquisitionTransfer(
  state: TransportSetupState,
  quote: TransportAcquisitionQuote,
  options: Readonly<{ cashAlreadyReserved?: boolean }> = {},
): TransportAcquisitionTransfer {
  if (!quote.eligible) throw new Error("An ineligible Transport acquisition cannot transfer ownership");
  if (quote.target === "route") {
    const routes = state.routes.map((route) => route.id === quote.routeId ? { ...route, ownerId: quote.attackerId } : route);
    const distributionCenters = state.distributionCenters;
    const paidPlayers = state.players.map((player) => player.id === quote.attackerId
      ? { ...player, cashCents: player.cashCents - (options.cashAlreadyReserved ? 0 : quote.priceCents) }
      : player.id === quote.defenderId
        ? { ...player, cashCents: player.cashCents + quote.priceCents }
        : player);
    return {
      players: paidPlayers.map((player) => {
        const materialStorage = transportMaterialStorageFor(player.id, routes, distributionCenters);
        const overflow = resolveTransportMaterialOverflow(player.materials, materialStorage);
        const overflowUnits = overflow.overflowSold.wood + overflow.overflowSold.stone + overflow.overflowSold.iron;
        return {
          ...player,
          cashCents: player.cashCents + overflowUnits * TRANSPORT_RULES.materialOverflowSaleCents,
          materials: overflow.materials,
          materialStorage,
        };
      }),
      routes,
      distributionCenters,
      protectedCells: state.protectedCells.filter(({ routeId }) => routeId !== quote.routeId),
    };
  }
  const distributionCenters = state.distributionCenters.map((facility) => facility.id === quote.facilityId
      ? { ...facility, ownerId: quote.attackerId, decommissioning: null }
      : facility);
  return {
    players: state.players.map((player) => {
      const materialStorage = transportMaterialStorageFor(player.id, state.routes, distributionCenters);
      const overflow = resolveTransportMaterialOverflow(player.materials, materialStorage);
      const overflowUnits = overflow.overflowSold.wood + overflow.overflowSold.stone + overflow.overflowSold.iron;
      return {
        ...player,
        cashCents: player.cashCents + overflowUnits * TRANSPORT_RULES.materialOverflowSaleCents,
        materials: overflow.materials,
        materialStorage,
      };
    }),
    routes: state.routes,
    distributionCenters,
    protectedCells: state.protectedCells,
  };
}

export function initiateTransportAcquisition(
  state: TransportSetupState,
  attackerId: string,
  mode: TransportAcquisitionMode,
  target: TransportAcquisitionTarget,
  targetId: string,
): TransportSetupState {
  const context = transportAcquisitionContextFromState(state);
  const quote = target === "route"
    ? quoteTransportRouteAcquisitions(state, attackerId, mode, context).find(({ routeId }) => routeId === targetId)
    : mode === "corporate-card"
      ? quoteTransportFacilityAcquisitions(state, attackerId, context).find(({ facilityId }) => facilityId === targetId)
      : null;
  if (!quote) throw new Error("That Transport acquisition target is unavailable");
  if (!quote.eligible || (quote.target === "route" && !quote.foothold)) {
    throw new Error(quote.unavailableReasons[0] ?? "That Transport acquisition is unavailable");
  }
  const cardId = quote.cardId;
  const actionId = `${mode}:${target}:${targetId}@${state.turnNumber}`;
  const players = state.players.map((player) => {
    if (player.id !== attackerId) return player;
    if (mode === "ordinary") return { ...player, cashCents: player.cashCents - quote.priceCents };
    return { ...player, actionCards: player.actionCards.filter((held) => held.cardId !== cardId) };
  });
  return validateTransportSetupState({
    ...state,
    players,
    retiredActionCards: cardId ? [...state.retiredActionCards, cardId] : state.retiredActionCards,
    ordinaryAcquisitionPlayerIds: mode === "ordinary"
      ? [...state.ordinaryAcquisitionPlayerIds, attackerId]
      : state.ordinaryAcquisitionPlayerIds,
    turnAllowances: mode === "ordinary"
      ? { ...state.turnAllowances, primaryActionUsed: true }
      : { ...state.turnAllowances, regularActionCardPlayed: true },
    pendingHostileActions: [...state.pendingHostileActions, {
      category: "acquisition",
      id: actionId,
      cardId,
      attackerId,
      defenderId: quote.defenderId,
      mode,
      target,
      targetId,
      fixedPriceCents: quote.priceCents,
      foothold: quote.target === "route" ? quote.foothold! : { kind: "facility", id: quote.facilityId },
      initiatedTurn: state.turnNumber,
    }],
    events: [...state.events, {
      type: "acquisition-initiated",
      playerId: attackerId,
      turnNumber: state.turnNumber,
      actionId,
      mode,
      target,
      targetId,
      defenderId: quote.defenderId,
      cardId,
      fixedPriceCents: quote.priceCents,
      foothold: quote.target === "route" ? quote.foothold! : { kind: "facility", id: quote.facilityId },
    }],
  });
}
