import {
  TRANSPORT_PRESET_FEATURES,
  TRANSPORT_RULES,
  currentTransportPlayer,
  assertTransportRouteUnlocked,
  validateTransportSetupState,
  type TransportSetupState,
} from "./domain.ts";
import type { TransportCoordinate } from "./routes.ts";
import { transportSubsidizedCashCost } from "./discounts.ts";

const key = ({ x, y }: TransportCoordinate): string => `${x},${y}`;

export type TransportRailConversionOption = Readonly<{
  routeId: string;
  cells: readonly TransportCoordinate[];
  developmentMoveCost: number;
  cashCostCents: number;
  stoneCost: number;
  ironCost: number;
  affordable: boolean;
  unavailableReason: string | null;
}>;

export function transportRailConversionOptions(state: TransportSetupState, playerId: string): readonly TransportRailConversionOption[] {
  const player = currentTransportPlayer(state);
  if (!player || player.id !== playerId || state.status !== "playing") return [];
  const converted = new Set(state.cellModes.filter(({ mode }) => mode === "rail").map(({ routeId, cell }) => `${routeId}@${key(cell)}`));
  const resourcesEnabled = TRANSPORT_PRESET_FEATURES[state.config.preset].resources;
  const seenStructures = new Set<string>();
  const options: TransportRailConversionOption[] = [];
  for (const route of state.routes.filter((candidate) => candidate.ownerId === playerId
    && candidate.mode === "road" && candidate.status === "operational")) {
    for (const cell of route.cells) {
      if (converted.has(`${route.id}@${key(cell)}`)) continue;
      const isWater = state.map.terrain[cell.y * state.map.width + cell.x] === "water";
      const span = isWater ? state.map.bridgeSpans.find((candidate) => candidate.cells.some((spanCell) => key(spanCell) === key(cell))) : null;
      const cells = span?.cells ?? [cell];
      const structureKey = `${route.id}:${cells.map(key).sort().join("|")}`;
      if (seenStructures.has(structureKey) || cells.some((candidate) => !route.cells.some((routeCell) => key(routeCell) === key(candidate)))) continue;
      seenStructures.add(structureKey);
      const count = cells.length;
      const cashCostCents = transportSubsidizedCashCost(
        state,
        playerId,
        count * TRANSPORT_RULES.railConversionCashCentsPerCell,
      );
      const stoneCost = resourcesEnabled ? count * TRANSPORT_RULES.railConversionStonePerCell : 0;
      const ironCost = resourcesEnabled ? count * TRANSPORT_RULES.railConversionIronPerCell : 0;
      let unavailableReason: string | null = null;
      if (cells.some((candidate) => converted.has(`${route.id}@${key(candidate)}`))) unavailableReason = "Bridge spans convert as one complete structure";
      else if (state.turnAllowances.developmentMoves + count > 6) unavailableReason = "Not enough development moves remain";
      else if (player.cashCents < cashCostCents) unavailableReason = "Not enough fictional cash";
      else if (player.materials.stone < stoneCost || player.materials.iron < ironCost) unavailableReason = "Not enough stone and iron";
      options.push({ routeId: route.id, cells, developmentMoveCost: count, cashCostCents, stoneCost, ironCost, affordable: unavailableReason === null, unavailableReason });
    }
  }
  return options;
}

export function convertTransportRouteCellsToRail(
  state: TransportSetupState,
  playerId: string,
  routeId: string,
  cells: readonly TransportCoordinate[],
): TransportSetupState {
  assertTransportRouteUnlocked(state, routeId);
  const requested = cells.map(key).sort().join("|");
  const option = transportRailConversionOptions(state, playerId).find((candidate) => candidate.routeId === routeId
    && candidate.cells.map(key).sort().join("|") === requested);
  if (!option) throw new Error("Those route cells are not eligible for rail conversion");
  if (!option.affordable) throw new Error(option.unavailableReason ?? "Rail conversion is unavailable");
  const next: TransportSetupState = {
    ...state,
    players: state.players.map((player) => player.id === playerId ? {
      ...player,
      cashCents: player.cashCents - option.cashCostCents,
      materials: {
        ...player.materials,
        stone: player.materials.stone - option.stoneCost,
        iron: player.materials.iron - option.ironCost,
      },
    } : player),
    cellModes: [...state.cellModes, ...option.cells.map((cell) => ({ routeId, cell, mode: "rail" as const }))],
    turnAllowances: { ...state.turnAllowances, developmentMoves: state.turnAllowances.developmentMoves + option.developmentMoveCost },
    events: [...state.events, {
      type: "route-cells-converted-to-rail",
      playerId,
      turnNumber: state.turnNumber,
      routeId,
      cells: option.cells,
      developmentMoveCost: option.developmentMoveCost,
      cashCostCents: option.cashCostCents,
      stoneCost: option.stoneCost,
      ironCost: option.ironCost,
    }],
  };
  return validateTransportSetupState(next);
}
