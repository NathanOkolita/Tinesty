import {
  getTransportActionCard,
  type TransportActionCardInstanceId,
} from "./cards.ts";

export type TransportConstructionCardDraft = Readonly<{
  cardId: TransportActionCardInstanceId;
  playerId: string;
  turnNumber: number;
  placementLimit: 6 | 9;
  placementsUsed: number;
  completedOperationalRoute: boolean;
}>;

export type TransportConstructionAllowanceSource = "normal" | "card";

export function transportConstructionCardPlacementLimit(
  cardId: TransportActionCardInstanceId,
): 6 | 9 | null {
  const definitionId = getTransportActionCard(cardId)?.id;
  return definitionId === "rapid-construction-6" ? 6
    : definitionId === "major-construction-9" ? 9
      : null;
}

export function createTransportConstructionCardDraft(
  cardId: TransportActionCardInstanceId,
  playerId: string,
  turnNumber: number,
): TransportConstructionCardDraft {
  const placementLimit = transportConstructionCardPlacementLimit(cardId);
  if (!placementLimit) throw new Error("That is not a Transport construction card");
  if (!playerId || !Number.isSafeInteger(turnNumber) || turnNumber < 1) {
    throw new Error("Transport construction-card draft identity is invalid");
  }
  return {
    cardId,
    playerId,
    turnNumber,
    placementLimit,
    placementsUsed: 0,
    completedOperationalRoute: false,
  };
}

export function validateTransportConstructionCardDraft(
  value: unknown,
): TransportConstructionCardDraft {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Transport construction-card draft is invalid");
  }
  const draft = value as TransportConstructionCardDraft;
  const expectedLimit = transportConstructionCardPlacementLimit(draft.cardId);
  if (!expectedLimit || expectedLimit !== draft.placementLimit || !draft.playerId
    || !Number.isSafeInteger(draft.turnNumber) || draft.turnNumber < 1
    || !Number.isSafeInteger(draft.placementsUsed) || draft.placementsUsed < 0
    || draft.placementsUsed > draft.placementLimit
    || typeof draft.completedOperationalRoute !== "boolean") {
    throw new Error("Transport construction-card draft is invalid");
  }
  return draft;
}

export function consumeTransportConstructionCardPlacements(
  draft: TransportConstructionCardDraft,
  placementCount: number,
  completedOperationalRoute: boolean,
): TransportConstructionCardDraft {
  validateTransportConstructionCardDraft(draft);
  if (!Number.isSafeInteger(placementCount) || placementCount < 1
    || draft.placementsUsed + placementCount > draft.placementLimit) {
    throw new Error("The Transport construction card does not have enough placements remaining");
  }
  return {
    ...draft,
    placementsUsed: draft.placementsUsed + placementCount,
    completedOperationalRoute: draft.completedOperationalRoute || completedOperationalRoute,
  };
}

export function assertTransportConstructionCardMayEndTurn(
  draft: TransportConstructionCardDraft | null,
): void {
  if (draft && !validateTransportConstructionCardDraft(draft).completedOperationalRoute) {
    throw new Error("Complete at least one operational route with the construction card before ending the turn");
  }
}
