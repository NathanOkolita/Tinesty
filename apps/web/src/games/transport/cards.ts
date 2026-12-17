export const TRANSPORT_ACTION_CARD_DEFINITIONS = [
  { id: "rapid-construction-6", name: "Rapid Construction", variant: "6 placements", copies: 4 },
  { id: "major-construction-9", name: "Major Construction", variant: "9 placements", copies: 4 },
  { id: "railway-conversion", name: "Railway Conversion", variant: "Whole completed land route", copies: 2 },
  { id: "construction-subsidy-1", name: "Construction Subsidy", variant: "1 turn", copies: 2 },
  { id: "construction-subsidy-2", name: "Construction Subsidy", variant: "2 turns", copies: 2 },
  { id: "construction-subsidy-3", name: "Construction Subsidy", variant: "3 turns", copies: 2 },
  { id: "route-security-6", name: "Route Security", variant: "6 unprotected grid cells", copies: 4 },
  { id: "route-security-9", name: "Route Security", variant: "9 unprotected grid cells", copies: 4 },
  { id: "production-boom-1", name: "Production Boom", variant: "1 collection", copies: 2 },
  { id: "production-boom-2", name: "Production Boom", variant: "2 collections", copies: 2 },
  { id: "production-boom-3", name: "Production Boom", variant: "3 collections", copies: 2 },
  { id: "hostile-takeover", name: "Hostile Takeover", variant: "Up to 9 grid cells", copies: 2 },
  { id: "corporate-takeover", name: "Corporate Takeover", variant: "Up to 9 grid cells or one DC", copies: 1 },
  { id: "production-restriction-1", name: "Lawyer: Production Restriction", variant: "1 collection", copies: 1 },
  { id: "production-restriction-2", name: "Lawyer: Production Restriction", variant: "2 collections", copies: 1 },
  { id: "production-restriction-3", name: "Lawyer: Production Restriction", variant: "3 collections", copies: 1 },
  { id: "cease-and-desist-1", name: "Lawyer: Cease and Desist", variant: "1 turn", copies: 1 },
  { id: "cease-and-desist-2", name: "Lawyer: Cease and Desist", variant: "2 turns", copies: 1 },
  { id: "cease-and-desist-3", name: "Lawyer: Cease and Desist", variant: "3 turns", copies: 1 },
  { id: "legal-protection-1", name: "Lawyer: Legal Protection", variant: "1 round", copies: 2 },
  { id: "legal-protection-2", name: "Lawyer: Legal Protection", variant: "2 rounds", copies: 2 },
  { id: "legal-protection-3", name: "Lawyer: Legal Protection", variant: "3 rounds", copies: 2 },
] as const;

export type TransportActionCardDefinitionId = (typeof TRANSPORT_ACTION_CARD_DEFINITIONS)[number]["id"];
export type TransportActionCardInstanceId = `${TransportActionCardDefinitionId}-${number}`;
export type TransportHeldActionCard = Readonly<{
  cardId: TransportActionCardInstanceId;
  drawnTurn: number;
}>;

export const TRANSPORT_ACTION_CARD_INSTANCE_IDS: readonly TransportActionCardInstanceId[] =
  TRANSPORT_ACTION_CARD_DEFINITIONS.flatMap(({ id, copies }) => Array.from(
    { length: copies },
    (_, index) => `${id}-${index + 1}` as TransportActionCardInstanceId,
  ));

if (TRANSPORT_ACTION_CARD_DEFINITIONS.length !== 22 || TRANSPORT_ACTION_CARD_INSTANCE_IDS.length !== 45) {
  throw new Error("Transport action-card catalog must contain 22 variants and 45 cards");
}

const CARD_BY_INSTANCE = new Map(TRANSPORT_ACTION_CARD_INSTANCE_IDS.map((cardId) => {
  const definition = TRANSPORT_ACTION_CARD_DEFINITIONS.find(({ id }) => cardId.startsWith(`${id}-`))!;
  return [cardId, definition] as const;
}));

export function getTransportActionCard(cardId: string) {
  return CARD_BY_INSTANCE.get(cardId as TransportActionCardInstanceId);
}

export function validateTransportActionCardOrder(value: unknown): TransportActionCardInstanceId[] {
  if (!Array.isArray(value) || value.length !== TRANSPORT_ACTION_CARD_INSTANCE_IDS.length
    || value.some((cardId) => typeof cardId !== "string" || !getTransportActionCard(cardId))
    || new Set(value).size !== value.length) {
    throw new Error("Transport action-card deck is invalid");
  }
  return value as TransportActionCardInstanceId[];
}
