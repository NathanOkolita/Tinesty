import {
  acceptTransportTradeOffer,
  buyTransportRouteTiles,
  buyTransportMaterials,
  createTransportTradeOffer,
  currentTransportPlayer,
  calculateTransportTurnIncome,
  drawTransportActionCard,
  endTransportTurn,
  initiateTransportEndgameCountdown,
  playTransportConstructionCard,
  playTransportConstructionSubsidyCard,
  playTransportProductionBoomCard,
  playTransportRailwayConversionCard,
  playTransportRouteSecurityCard,
  playTransportLegalProtectionCard,
  playTransportHostileLawyerCard,
  resolveTransportPendingHostileActions,
  selectTransportStartingVillage,
  secondTransportEndgameCountdown,
  TRANSPORT_PRESET_FEATURES,
  TRANSPORT_RULES,
  transportAllTownsConnected,
  transportTradeBundleValueCents,
  withdrawTransportTradeOffer,
  type TransportSetupPlayer,
  type TransportSetupState,
  type TransportTradeBundle,
} from "./domain.ts";
import { getAiBehaviorProfile, getAiOpponent, type AiPersonality } from "../../lib/aiRoster.ts";
import { calculateTransportPlayerScore } from "./scoring.ts";
import {
  placeTransportRailCell,
  placeTransportRoadCell,
  transportConstructionOptions,
  transportRailConstructionOptions,
} from "./construction.ts";
import { getTransportActionCard } from "./cards.ts";
import {
  buildTransportDistributionCenter,
  transportDistributionCenterOptions,
  transportFacilityUpgradeOptions,
  upgradeTransportFacility,
} from "./facilities.ts";
import { placeTransportShippingCell, transportShippingOptions } from "./shipping.ts";
import type { TransportConstructionAllowanceSource } from "./constructionCards.ts";
import {
  initiateTransportAcquisition,
  planTransportAcquisitionTransfer,
  quoteTransportFacilityAcquisitions,
  quoteTransportRouteAcquisitions,
  transportAcquisitionContextFromState,
  type TransportRouteAcquisitionQuote,
} from "./acquisitions.ts";

function requireComputer(player: TransportSetupPlayer | null | undefined): TransportSetupPlayer {
  if (!player || player.kind !== "computer" || !player.aiDifficulty || !player.aiOpponentId) {
    throw new Error("Transport computer action requires the active configured opponent");
  }
  return player;
}

function difficultyChoiceIndex(player: TransportSetupPlayer, optionCount: number): number {
  if (optionCount < 2) return 0;
  const behavior = getAiBehaviorProfile(player.aiOpponentId!);
  const difficultyIndex = player.aiDifficulty === "expert" ? 0 : player.aiDifficulty === "intermediate" ? 1 : 2;
  const planningAdjustment = behavior.planning === 2 ? -1 : behavior.planning === 0 ? 1 : 0;
  return Math.max(0, Math.min(optionCount - 1, difficultyIndex + planningAdjustment));
}

const QUICK_ENDGAME_PERSONALITIES = new Set<AiPersonality>([
  "aggressive", "enterprising", "optimistic", "resourceful",
]);
const PATIENT_ENDGAME_PERSONALITIES = new Set<AiPersonality>([
  "cautious", "conservative", "methodical", "patient",
]);
const ROAD_FIRST_PERSONALITIES = new Set<AiPersonality>([
  "cautious", "conservative", "patient",
]);
const RAIL_FIRST_PERSONALITIES = new Set<AiPersonality>([
  "analytical", "balanced", "calculating", "mathematical", "methodical",
]);

function transportComputerPersonality(player: TransportSetupPlayer): AiPersonality {
  const personality = getAiOpponent(player.aiOpponentId!)?.personality;
  if (!personality) throw new Error("Transport computer personality is unavailable");
  return personality;
}

function computerEndgameOutlook(state: TransportSetupState, player: TransportSetupPlayer): number {
  const score = calculateTransportPlayerScore(state, player.id);
  const horizon = player.aiDifficulty === "expert" ? 2 : player.aiDifficulty === "intermediate" ? 1 : 0;
  if (state.config.victory === "network") {
    const unfinishedRoutes = state.routes.filter(({ ownerId, status }) => ownerId === player.id && status === "unfinished").length;
    return score.networkTowns * 1_000_000 + horizon * (unfinishedRoutes * 100_000 + player.routeTiles * 10_000);
  }
  const income = calculateTransportTurnIncome(state, player.id);
  const netIncome = income.routeRevenueCents + income.facilityRevenueCents + income.sharedAccessRevenueCents
    + income.foodCashCents + income.overflowCashCents - income.maintenanceCents;
  return score.grossWealthCents + horizon * Math.max(0, netIncome);
}

/**
 * Uses only public committed state. The policy affects whether a legal vote is
 * taken; the ordinary domain commands remain authoritative for timing/replay.
 */
export function transportComputerEndgameDecision(
  state: TransportSetupState,
  player: TransportSetupPlayer,
): "initiate" | "second" | null {
  if (state.status !== "playing" || state.tileBankCount !== 0 || transportAllTownsConnected(state)) return null;
  if (state.endgame?.reason === "natural") return null;
  const action = state.endgame ? "second" : "initiate";
  if (action === "second" && (state.endgame!.initiatorId === player.id
    || state.endgame!.secondedPlayerIds.includes(player.id))) return null;

  const outlooks = state.players.map((candidate) => ({
    player: candidate,
    value: computerEndgameOutlook(state, candidate),
  })).sort((left, right) => right.value - left.value || left.player.id.localeCompare(right.player.id));
  const own = outlooks.find(({ player: candidate }) => candidate.id === player.id)!.value;
  const bestOther = outlooks.find(({ player: candidate }) => candidate.id !== player.id)!.value;
  const opponent = getAiOpponent(player.aiOpponentId!);
  const personality = opponent?.personality;
  if (own < bestOther) return null;
  if (own === bestOther) return personality && QUICK_ENDGAME_PERSONALITIES.has(personality) ? action : null;

  const leadRatio = bestOther <= 0 ? 1 : (own - bestOther) / bestOther;
  if (player.aiDifficulty === "expert") return action;
  if (player.aiDifficulty === "intermediate") {
    return personality && PATIENT_ENDGAME_PERSONALITIES.has(personality) && leadRatio < 0.05 ? null : action;
  }
  return personality && QUICK_ENDGAME_PERSONALITIES.has(personality) || leadRatio >= 0.1 ? action : null;
}

function playComputerEndgameAction(state: TransportSetupState, player: TransportSetupPlayer): TransportSetupState | null {
  const decision = transportComputerEndgameDecision(state, player);
  if (decision === "initiate") return initiateTransportEndgameCountdown(state, player.id);
  if (decision === "second") return secondTransportEndgameCountdown(state, player.id);
  return null;
}

function ordinaryAcquisitionPolicy(player: TransportSetupPlayer): Readonly<{
  minimumTownGain: number;
  maximumCashShare: number;
}> {
  const personality = transportComputerPersonality(player);
  const quick = QUICK_ENDGAME_PERSONALITIES.has(personality);
  const patient = PATIENT_ENDGAME_PERSONALITIES.has(personality);
  const base = player.aiDifficulty === "expert"
    ? { minimumTownGain: 1, maximumCashShare: 0.8 }
    : player.aiDifficulty === "intermediate"
      ? { minimumTownGain: 2, maximumCashShare: 0.4 }
      : { minimumTownGain: 3, maximumCashShare: 0.25 };
  return {
    minimumTownGain: Math.max(1, base.minimumTownGain + (patient ? 1 : quick ? -1 : 0)),
    maximumCashShare: Math.min(0.9, Math.max(0.15, base.maximumCashShare + (quick ? 0.1 : patient ? -0.1 : 0))),
  };
}

/**
 * Chooses only from public, already validated quotes. Ordinary acquisition is
 * intentionally a network tactic: paying four times asset value is not a
 * sensible gross-wealth purchase, so computer players preserve that cash in a
 * Gross Wealth match. Difficulty and personality change risk tolerance, never
 * legality or hidden information.
 */
export function transportComputerOrdinaryAcquisitionDecision(
  state: TransportSetupState,
  player: TransportSetupPlayer,
): TransportRouteAcquisitionQuote | null {
  if (state.config.victory !== "network") return null;
  const policy = ordinaryAcquisitionPolicy(player);
  const currentTowns = calculateTransportPlayerScore(state, player.id).networkTowns;
  const reserve = TRANSPORT_RULES.routeTilePurchaseCents * 2;
  const candidates = quoteTransportRouteAcquisitions(
    state,
    player.id,
    "ordinary",
    transportAcquisitionContextFromState(state),
  ).filter(({ eligible, priceCents }) => eligible
    && priceCents <= player.cashCents * policy.maximumCashShare
    && player.cashCents - priceCents >= reserve)
    .map((quote) => {
      const transfer = planTransportAcquisitionTransfer(state, quote);
      const projected = {
        ...state,
        players: transfer.players,
        routes: transfer.routes,
        distributionCenters: transfer.distributionCenters,
        protectedCells: transfer.protectedCells,
      };
      return {
        quote,
        townGain: calculateTransportPlayerScore(projected, player.id).networkTowns - currentTowns,
      };
    })
    .filter(({ townGain }) => townGain >= policy.minimumTownGain)
    .sort((left, right) => right.townGain - left.townGain
      || left.quote.priceCents - right.quote.priceCents
      || left.quote.routeId.localeCompare(right.quote.routeId));
  return candidates[0]?.quote ?? null;
}

function playComputerOrdinaryAcquisition(
  state: TransportSetupState,
  player: TransportSetupPlayer,
): TransportSetupState | null {
  const quote = transportComputerOrdinaryAcquisitionDecision(state, player);
  return quote
    ? initiateTransportAcquisition(state, player.id, "ordinary", "route", quote.routeId)
    : null;
}

export function transportComputerActionKey(state: TransportSetupState): string {
  if (state.status === "selecting-villages") {
    const id = state.selectionOrder[state.selectionIndex];
    return id ? `transport:village:${state.selectionIndex}:${id}` : "";
  }
  if (state.status !== "playing") return "";
  return `transport:turn:${state.turnNumber}:${state.currentTurnIndex}:${state.events.length}`;
}

function selectComputerVillage(state: TransportSetupState, player: TransportSetupPlayer): TransportSetupState {
  const personality = transportComputerPersonality(player);
  const resourceWeight = RAIL_FIRST_PERSONALITIES.has(personality) ? 20 : ROAD_FIRST_PERSONALITIES.has(personality) ? 8 : 12;
  const nearbyTownWeight = QUICK_ENDGAME_PERSONALITIES.has(personality) ? 150 : ROAD_FIRST_PERSONALITIES.has(personality) ? 80 : 100;
  const centerWeight = ROAD_FIRST_PERSONALITIES.has(personality) ? 5 : 1;
  const claimed = new Set(state.players.flatMap(({ startingVillageId }) => startingVillageId ? [startingVillageId] : []));
  const options = state.map.towns.filter(({ id }) => !claimed.has(id)).map((town) => {
    let resourceValue = 0;
    let nearbyTowns = 0;
    for (let y = town.y - 2; y <= town.y + 2; y += 1) for (let x = town.x - 2; x <= town.x + 2; x += 1) {
      if (x < 0 || y < 0 || x >= state.map.width || y >= state.map.height) continue;
      const distance = Math.abs(x - town.x) + Math.abs(y - town.y);
      if (distance <= 2 && state.map.towns.some((candidate) => candidate.id !== town.id && candidate.x === x && candidate.y === y)) nearbyTowns += 1;
      if (distance <= 1) {
        const resource = state.resources[y * state.map.width + x];
        resourceValue += resource === "iron" ? 4 : resource === "stone" || resource === "wood" ? 3 : 1;
      }
    }
    const centerDistance = Math.abs(town.x - (state.map.width - 1) / 2) + Math.abs(town.y - (state.map.height - 1) / 2);
    return { town, score: nearbyTowns * nearbyTownWeight + resourceValue * resourceWeight - centerDistance * centerWeight };
  }).sort((left, right) => right.score - left.score || left.town.id.localeCompare(right.town.id));
  const selected = options[difficultyChoiceIndex(player, options.length)]?.town;
  if (!selected) throw new Error("Transport computer has no available starting village");
  return selectTransportStartingVillage(state, player.id, selected.id);
}

function playComputerRoadAction(state: TransportSetupState, player: TransportSetupPlayer): TransportSetupState | null {
  const allowanceSource: TransportConstructionAllowanceSource = state.activeConstructionCard ? "card" : "normal";
  const options = transportConstructionOptions(state, player.id, allowanceSource).map((option) => ({
    option,
    score: option.destinationTownIds.length * 10_000
      + (option.mergeAllowed ? 20_000 : 0)
      - Math.min(...state.map.towns.map((town) => Math.abs(town.x - option.x) + Math.abs(town.y - option.y))),
  })).sort((left, right) => right.score - left.score || left.option.y - right.option.y || left.option.x - right.option.x);
  const selected = (state.activeConstructionCard && !state.activeConstructionCard.completedOperationalRoute
    ? options.find(({ option }) => option.mergeAllowed || option.destinationTownIds.length > 0)?.option
    : options.find(({ option }) => option.mergeAllowed)?.option)
    ?? options[difficultyChoiceIndex(player, options.length)]?.option;
  if (!selected) return null;
  return placeTransportRoadCell(state, player.id, selected, { ...choicesFor(selected), allowanceSource });
}

function choicesFor(option: ReturnType<typeof transportConstructionOptions>[number]) {
  if (option.mergeAllowed) return { mergeRouteIds: option.routeIds };
  return {
    routeId: option.routeIds[0],
    originTownId: option.originTownIds[0],
    originDistributionCenterId: option.originDistributionCenterIds[0],
    destinationTownId: option.destinationTownIds[0],
  };
}

function playComputerRailAction(state: TransportSetupState, player: TransportSetupPlayer): TransportSetupState | null {
  const allowanceSource: TransportConstructionAllowanceSource = state.activeConstructionCard ? "card" : "normal";
  if (player.aiDifficulty !== "expert" && allowanceSource === "normal") return null;
  const placementFee = allowanceSource === "card" ? 0 : state.turnAllowances.constructionPlacements >= TRANSPORT_RULES.freeConstructionPlacements
    ? TRANSPORT_RULES.additionalPlacementCents : 0;
  const resources = TRANSPORT_PRESET_FEATURES[state.config.preset].resources;
  if (player.cashCents < placementFee + TRANSPORT_RULES.railConversionCashCentsPerCell) return null;
  if (resources && (player.materials.stone < TRANSPORT_RULES.railConversionStonePerCell
    || player.materials.iron < TRANSPORT_RULES.railConversionIronPerCell)) return null;
  const options = transportRailConstructionOptions(state, player.id, allowanceSource)
    .sort((left, right) => Number(right.mergeAllowed) - Number(left.mergeAllowed)
      || right.destinationTownIds.length - left.destinationTownIds.length
      || left.y - right.y || left.x - right.x);
  const option = (state.activeConstructionCard && !state.activeConstructionCard.completedOperationalRoute
    ? options.find((candidate) => candidate.mergeAllowed || candidate.destinationTownIds.length > 0)
    : options[0]) ?? options[0];
  return option ? placeTransportRailCell(state, player.id, option, { ...choicesFor(option), allowanceSource }) : null;
}

function playComputerShippingAction(state: TransportSetupState, player: TransportSetupPlayer): TransportSetupState | null {
  const allowanceSource: TransportConstructionAllowanceSource = state.activeConstructionCard ? "card" : "normal";
  if ((player.aiDifficulty !== "expert" && allowanceSource === "normal") || state.map.family !== "coast-islands") return null;
  const options = transportShippingOptions(state, player.id, allowanceSource).filter(({ affordable }) => affordable)
    .sort((left, right) => Number(right.mergeAllowed) - Number(left.mergeAllowed)
      || right.destinationTownIds.length - left.destinationTownIds.length
      || left.y - right.y || left.x - right.x);
  const option = (state.activeConstructionCard && !state.activeConstructionCard.completedOperationalRoute
    ? options.find((candidate) => candidate.mergeAllowed || candidate.destinationTownIds.length > 0)
    : options[0]) ?? options[0];
  if (!option) return null;
  return placeTransportShippingCell(state, player.id, { x: option.x, y: option.y },
    option.mergeAllowed ? { mergeRouteIds: option.routeIds } : option.placementChoices[0] ?? {}, allowanceSource);
}

function playComputerActionCard(state: TransportSetupState, player: TransportSetupPlayer): TransportSetupState | null {
  if (state.turnAllowances.regularActionCardPlayed) return null;
  const eligibleCards = player.actionCards
    .filter(({ drawnTurn }) => drawnTurn < state.turnNumber)
    .map((held) => ({ held, card: getTransportActionCard(held.cardId) }))
    .filter((entry) => entry.card);

  for (const { held, card } of eligibleCards) {
    if (card!.id === "hostile-takeover" || card!.id === "corporate-takeover") {
      const context = transportAcquisitionContextFromState(state);
      if (card!.id === "corporate-takeover") {
        const facility = quoteTransportFacilityAcquisitions(state, player.id, context)
          .filter(({ eligible }) => eligible)
          .sort((left, right) => left.facilityId.localeCompare(right.facilityId))[0];
        if (facility) return initiateTransportAcquisition(state, player.id, "corporate-card", "facility", facility.facilityId);
      }
      const mode = card!.id === "hostile-takeover" ? "hostile-card" as const : "corporate-card" as const;
      const route = quoteTransportRouteAcquisitions(state, player.id, mode, context)
        .filter(({ eligible }) => eligible)
        .sort((left, right) => right.priceCents - left.priceCents || left.routeId.localeCompare(right.routeId))[0];
      if (route) return initiateTransportAcquisition(state, player.id, mode, "route", route.routeId);
    }
    if (card!.id === "rapid-construction-6" || card!.id === "major-construction-9") {
      if (state.ceaseAndDesists.some(({ playerId }) => playerId === player.id)) continue;
      const activated = playTransportConstructionCard(state, player.id, held.cardId);
      const canCompleteRoad = transportConstructionOptions(activated, player.id, "card")
        .some((option) => option.mergeAllowed || option.destinationTownIds.length > 0);
      const canCompleteShipping = state.map.family === "coast-islands" && transportShippingOptions(activated, player.id, "card")
        .some((option) => option.affordable && (option.mergeAllowed
          || option.placementChoices.some(({ destinationTownId }) => Boolean(destinationTownId))));
      if (canCompleteRoad || canCompleteShipping) return activated;
    }
    if (card!.id === "construction-subsidy-1" || card!.id === "construction-subsidy-2" || card!.id === "construction-subsidy-3") {
      return playTransportConstructionSubsidyCard(state, player.id, held.cardId);
    }
    if (card!.id === "production-boom-1" || card!.id === "production-boom-2" || card!.id === "production-boom-3") {
      return playTransportProductionBoomCard(state, player.id, held.cardId);
    }
    if (card!.id === "railway-conversion") {
      const routes = state.routes.filter((route) => route.ownerId === player.id
        && route.status === "operational"
        && route.mode !== "shipping"
        && route.cells.some((cell) => !state.cellModes.some((record) => record.routeId === route.id
          && record.mode === "rail" && record.cell.x === cell.x && record.cell.y === cell.y)))
        .sort((left, right) => right.cells.length - left.cells.length || left.id.localeCompare(right.id));
      const route = routes[difficultyChoiceIndex(player, routes.length)];
      if (route) return playTransportRailwayConversionCard(state, player.id, held.cardId, route.id);
    }
    const limit = card!.id === "route-security-6" ? 6 : card!.id === "route-security-9" ? 9 : 0;
    if (limit > 0) {
      const routes = state.routes.map((route) => ({
        route,
        remaining: route.cells.filter((cell) => !state.protectedCells.some((record) => record.routeId === route.id
          && record.cell.x === cell.x && record.cell.y === cell.y)).length,
      })).filter(({ route, remaining }) => route.ownerId === player.id && route.status === "operational"
        && remaining > 0 && remaining <= limit)
        .sort((left, right) => right.remaining - left.remaining || left.route.id.localeCompare(right.route.id));
      const target = routes[difficultyChoiceIndex(player, routes.length)];
      if (target) return playTransportRouteSecurityCard(state, player.id, held.cardId, target.route.id);
    }
    if (card!.id === "legal-protection-1" || card!.id === "legal-protection-2" || card!.id === "legal-protection-3") {
      if (!state.legalProtections.some(({ playerId }) => playerId === player.id)) {
        return playTransportLegalProtectionCard(state, player.id, held.cardId);
      }
    }
    if (card!.id.startsWith("production-restriction-") || card!.id.startsWith("cease-and-desist-")) {
      const target = state.players.filter(({ id }) => id !== player.id
        && !state.legalProtections.some(({ playerId }) => playerId === id))
        .sort((left, right) => {
          const leftScore = calculateTransportPlayerScore(state, left.id);
          const rightScore = calculateTransportPlayerScore(state, right.id);
          const leftValue = state.config.victory === "network" ? leftScore.networkTowns : leftScore.grossWealthCents;
          const rightValue = state.config.victory === "network" ? rightScore.networkTowns : rightScore.grossWealthCents;
          return rightValue - leftValue || left.id.localeCompare(right.id);
        })[0];
      if (target) return playTransportHostileLawyerCard(state, player.id, target.id, held.cardId);
    }
  }
  return null;
}

const EMPTY_TRADE_BUNDLE: TransportTradeBundle = { cashCents: 0, wood: 0, stone: 0, iron: 0 };

function computerAlreadyTradedThisTurn(state: TransportSetupState, playerId: string): boolean {
  return state.events.some((event) => {
    if (event.type !== "trade-offer-created" && event.type !== "trade-offer-modified"
      && event.type !== "trade-offer-withdrawn" && event.type !== "trade-offer-accepted") return false;
    return event.turnNumber === state.turnNumber && event.playerId === playerId;
  });
}

function tradeAcceptanceRatio(player: TransportSetupPlayer): number {
  const behavior = getAiBehaviorProfile(player.aiOpponentId!);
  const base = player.aiDifficulty === "expert" ? 1.1 : player.aiDifficulty === "intermediate" ? 1 : 0.75;
  const adjusted = base + behavior.conservation * 0.025 - behavior.opportunism * 0.025;
  return Math.max(0.65, Math.min(player.aiDifficulty === "expert" ? 1.2 : 1, adjusted));
}

function playComputerTradeAction(state: TransportSetupState, player: TransportSetupPlayer): TransportSetupState | null {
  if (!TRANSPORT_PRESET_FEATURES[state.config.preset].trading || computerAlreadyTradedThisTurn(state, player.id)) return null;

  const acceptable = state.tradeOffers.filter(({ ownerId, give, want }) => ownerId !== player.id
    && transportTradeBundleValueCents(give) >= transportTradeBundleValueCents(want) * tradeAcceptanceRatio(player))
    .sort((left, right) => {
      const leftMargin = transportTradeBundleValueCents(left.give) - transportTradeBundleValueCents(left.want);
      const rightMargin = transportTradeBundleValueCents(right.give) - transportTradeBundleValueCents(right.want);
      return rightMargin - leftMargin || left.id.localeCompare(right.id);
    });
  for (const offer of acceptable) {
    try {
      return acceptTransportTradeOffer(state, player.id, offer.id, offer.version);
    } catch {
      // The shared command remains authoritative for balances, storage, and
      // offer versions. An unaffordable public offer is simply skipped.
    }
  }

  const ownOffers = state.tradeOffers.filter(({ ownerId }) => ownerId === player.id)
    .sort((left, right) => left.createdTurn - right.createdTurn || left.id.localeCompare(right.id));
  const stale = ownOffers.find(({ createdTurn }) => state.turnNumber - createdTurn >= state.players.length * 2);
  if (stale) return withdrawTransportTradeOffer(state, player.id, stale.id);
  if (ownOffers.length > 0) return null;

  const material = [...(["wood", "stone", "iron"] as const)]
    .sort((left, right) => player.materials[left] - player.materials[right] || left.localeCompare(right))[0]!;
  const behavior = getAiBehaviorProfile(player.aiOpponentId!);
  const basePremium = player.aiDifficulty === "beginner" ? 20_000
    : player.aiDifficulty === "intermediate" ? 15_000 : TRANSPORT_RULES.materialSaleCents;
  const cashPremium = Math.max(TRANSPORT_RULES.materialSaleCents,
    basePremium + behavior.risk * 2_500 - behavior.conservation * 2_500);
  if (player.cashCents < cashPremium) return null;
  return createTransportTradeOffer(state, player.id, {
    give: { ...EMPTY_TRADE_BUNDLE, cashCents: cashPremium },
    want: { ...EMPTY_TRADE_BUNDLE, [material]: 1 },
  });
}

function playComputerFacilityAction(state: TransportSetupState, player: TransportSetupPlayer): TransportSetupState | null {
  if (state.turnAllowances.primaryActionUsed || player.distributionCentersRemaining < 1) return null;
  const options = [...transportDistributionCenterOptions(state, player.id)]
    .filter((option) => {
      const route = state.routes.find(({ id }) => id === option.routeId);
      return route?.origin?.kind === "town" && route.destination?.kind === "town";
    })
    .sort((left, right) => Number(left.sharedAccess) - Number(right.sharedAccess)
      || left.routeId.localeCompare(right.routeId) || left.cell.y - right.cell.y || left.cell.x - right.cell.x);
  const affordable = options.filter(({ affordable }) => affordable);
  const selected = affordable[difficultyChoiceIndex(player, affordable.length)];
  if (selected) return buildTransportDistributionCenter(state, player.id, selected.routeId, selected.cell);
  if (!TRANSPORT_PRESET_FEATURES[state.config.preset].resources || options.length === 0
    || state.turnAllowances.materialsBought >= TRANSPORT_RULES.materialBuyLimit) return null;
  const target = options[0]!;
  for (const material of ["wood", "stone", "iron"] as const) {
    const deficit = target[`${material}Cost`] - player.materials[material];
    const quantity = Math.min(deficit, TRANSPORT_RULES.materialBuyLimit - state.turnAllowances.materialsBought);
    if (quantity > 0 && player.cashCents >= quantity * TRANSPORT_RULES.materialPurchaseCents
      && player.materials.wood + player.materials.stone + player.materials.iron + quantity <= player.materialStorage) {
      return buyTransportMaterials(state, player.id, material, quantity);
    }
  }
  return null;
}

function playComputerFacilityUpgradeAction(state: TransportSetupState, player: TransportSetupPlayer): TransportSetupState | null {
  const options = [...transportFacilityUpgradeOptions(state, player.id)]
    .sort((left, right) => left.facilityId.localeCompare(right.facilityId));
  const affordable = options.filter(({ affordable }) => affordable);
  const selected = affordable[difficultyChoiceIndex(player, affordable.length)];
  if (selected) return upgradeTransportFacility(state, player.id, selected.facilityId);
  const target = options[0];
  if (!target || state.turnAllowances.materialsBought >= TRANSPORT_RULES.materialBuyLimit) return null;
  for (const material of ["wood", "stone", "iron"] as const) {
    const deficit = target[`${material}Cost`] - player.materials[material];
    const quantity = Math.min(deficit, TRANSPORT_RULES.materialBuyLimit - state.turnAllowances.materialsBought);
    if (quantity > 0 && player.cashCents >= quantity * TRANSPORT_RULES.materialPurchaseCents
      && player.materials.wood + player.materials.stone + player.materials.iron + quantity <= player.materialStorage) {
      return buyTransportMaterials(state, player.id, material, quantity);
    }
  }
  return null;
}

function playComputerConstructionAction(state: TransportSetupState, player: TransportSetupPlayer): TransportSetupState | null {
  const personality = transportComputerPersonality(player);
  const actions = ROAD_FIRST_PERSONALITIES.has(personality)
    ? [playComputerRoadAction, playComputerRailAction, playComputerShippingAction]
    : RAIL_FIRST_PERSONALITIES.has(personality)
      ? [playComputerRailAction, playComputerShippingAction, playComputerRoadAction]
      : [playComputerShippingAction, playComputerRailAction, playComputerRoadAction];
  for (const action of actions) {
    const next = action(state, player);
    if (next) return next;
  }
  return null;
}

function completeRequiredComputerConstructionCardRoute(
  state: TransportSetupState,
  player: TransportSetupPlayer,
): TransportSetupState | null {
  if (!state.activeConstructionCard || state.activeConstructionCard.completedOperationalRoute) return null;
  const road = transportConstructionOptions(state, player.id, "card")
    .find((option) => option.mergeAllowed || option.destinationTownIds.length > 0);
  if (road) return placeTransportRoadCell(state, player.id, road, { ...choicesFor(road), allowanceSource: "card" });
  const shipping = transportShippingOptions(state, player.id, "card")
    .find((option) => option.affordable && (option.mergeAllowed
      || option.placementChoices.some(({ destinationTownId }) => Boolean(destinationTownId))));
  if (shipping) return placeTransportShippingCell(state, player.id, { x: shipping.x, y: shipping.y },
    shipping.mergeAllowed ? { mergeRouteIds: shipping.routeIds } : shipping.placementChoices[0] ?? {}, "card");
  throw new Error("Transport computer construction-card completion is no longer legal");
}

/** One visible, strictly validated AI micro-action. */
export function playTransportComputerAction(state: TransportSetupState): TransportSetupState {
  if (state.status === "selecting-villages") {
    const player = requireComputer(state.players.find(({ id }) => id === state.selectionOrder[state.selectionIndex]));
    return selectComputerVillage(state, player);
  }
  const player = requireComputer(currentTransportPlayer(state));
  if (state.pendingHostileActions.some(({ defenderId }) => defenderId === player.id)) {
    const protection = player.actionCards.find(({ cardId, drawnTurn }) => drawnTurn < state.turnNumber
      && getTransportActionCard(cardId)?.id.startsWith("legal-protection-"));
    return resolveTransportPendingHostileActions(state, player.id, protection?.cardId ?? null);
  }
  const requiredCardCompletion = completeRequiredComputerConstructionCardRoute(state, player);
  if (requiredCardCompletion) return requiredCardCompletion;
  const endgame = playComputerEndgameAction(state, player);
  if (endgame) return endgame;
  const card = playComputerActionCard(state, player);
  if (card) return card;
  const acquisition = playComputerOrdinaryAcquisition(state, player);
  if (acquisition) return acquisition;
  const trade = playComputerTradeAction(state, player);
  if (trade) return trade;
  const facilityUpgrade = playComputerFacilityUpgradeAction(state, player);
  if (facilityUpgrade) return facilityUpgrade;
  const facility = playComputerFacilityAction(state, player);
  if (facility) return facility;
  if (!state.ceaseAndDesists.some(({ playerId }) => playerId === player.id)
    && (state.activeConstructionCard || (state.turnAllowances.constructionPlacements < 3
    && (!state.turnAllowances.primaryActionUsed || state.turnAllowances.constructionPlacements > 0)))) {
    const construction = playComputerConstructionAction(state, player);
    if (construction) return construction;
  }
  if (player.routeTiles === 0 && state.tileBankCount > 0 && state.turnAllowances.routeTilesBought < 3
    && player.cashCents >= 50_000) {
    return buyTransportRouteTiles(state, player.id, 1);
  }
  if (state.config.preset !== "pioneer" && !state.turnAllowances.primaryActionUsed
    && player.actionCards.length < 3 && state.actionCardDrawCount < state.actionCardOrder.length) {
    return drawTransportActionCard(state, player.id);
  }
  return endTransportTurn(state, player.id);
}
