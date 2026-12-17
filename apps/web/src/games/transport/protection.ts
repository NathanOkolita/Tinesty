import {
  TRANSPORT_PRESET_FEATURES,
  TRANSPORT_RULES,
  currentTransportPlayer,
  assertTransportRouteUnlocked,
  validateTransportSetupState,
  type TransportSetupState,
} from "./domain.ts";
import type { TransportCoordinate } from "./routes.ts";

const key = ({ x, y }: TransportCoordinate): string => `${x},${y}`;

export type TransportProtectionOption = Readonly<{
  routeId: string;
  cells: readonly TransportCoordinate[];
  developmentMoveCost: number;
  cashCostCents: number;
  affordable: boolean;
  unavailableReason: string | null;
}>;

export function transportProtectionOptions(
  state: TransportSetupState,
  playerId: string,
): readonly TransportProtectionOption[] {
  const player = currentTransportPlayer(state);
  if (!player || player.id !== playerId || state.status !== "playing"
    || !TRANSPORT_PRESET_FEATURES[state.config.preset].protection) return [];
  const protectedKeys = new Set(state.protectedCells.map(({ routeId, cell }) => `${routeId}@${key(cell)}`));
  const seenStructures = new Set<string>();
  const options: TransportProtectionOption[] = [];
  for (const route of state.routes.filter((candidate) => candidate.ownerId === playerId && candidate.status === "operational")) {
    for (const cell of route.cells) {
      if (protectedKeys.has(`${route.id}@${key(cell)}`)) continue;
      const isWater = state.map.terrain[cell.y * state.map.width + cell.x] === "water";
      const span = isWater ? state.map.bridgeSpans.find((candidate) => candidate.cells.some((spanCell) => key(spanCell) === key(cell))) : null;
      const cells = span?.cells ?? [cell];
      const structureKey = `${route.id}:${cells.map(key).sort().join("|")}`;
      if (seenStructures.has(structureKey) || cells.some((candidate) => !route.cells.some((routeCell) => key(routeCell) === key(candidate)))) continue;
      seenStructures.add(structureKey);
      const count = cells.length;
      const cashCostCents = count * TRANSPORT_RULES.protectionCashCentsPerCell;
      let unavailableReason: string | null = null;
      if (cells.some((candidate) => protectedKeys.has(`${route.id}@${key(candidate)}`))) unavailableReason = "Bridge spans must be protected as one complete structure";
      else if (state.turnAllowances.developmentMoves + count > 6) unavailableReason = "Not enough development moves remain";
      else if (player.cashCents < cashCostCents) unavailableReason = "Not enough fictional cash";
      options.push({
        routeId: route.id,
        cells,
        developmentMoveCost: count,
        cashCostCents,
        affordable: unavailableReason === null,
        unavailableReason,
      });
    }
  }
  return options;
}

export function protectTransportRouteCells(
  state: TransportSetupState,
  playerId: string,
  routeId: string,
  cells: readonly TransportCoordinate[],
): TransportSetupState {
  assertTransportRouteUnlocked(state, routeId);
  const requested = cells.map(key).sort().join("|");
  const option = transportProtectionOptions(state, playerId).find((candidate) => candidate.routeId === routeId
    && candidate.cells.map(key).sort().join("|") === requested);
  if (!option) throw new Error("Those route cells are not eligible for protection");
  if (!option.affordable) throw new Error(option.unavailableReason ?? "Route protection is unavailable");
  return validateTransportSetupState({
    ...state,
    players: state.players.map((player) => player.id === playerId
      ? { ...player, cashCents: player.cashCents - option.cashCostCents }
      : player),
    protectedCells: [...state.protectedCells, ...option.cells.map((cell) => ({ routeId, cell }))],
    turnAllowances: {
      ...state.turnAllowances,
      developmentMoves: state.turnAllowances.developmentMoves + option.developmentMoveCost,
    },
    events: [...state.events, {
      type: "route-cells-protected",
      playerId,
      turnNumber: state.turnNumber,
      routeId,
      cells: option.cells,
      developmentMoveCost: option.developmentMoveCost,
      cashCostCents: option.cashCostCents,
    }],
  });
}
