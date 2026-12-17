import {
  TRANSPORT_PRESET_FEATURES,
  TRANSPORT_RULES,
  currentTransportPlayer,
  assertTransportRouteUnlocked,
  validateTransportSetupState,
  type TransportCellLevelRecord,
  type TransportInfrastructureLevel,
  type TransportSetupState,
} from "./domain.ts";
import type { TransportCoordinate, TransportMode } from "./routes.ts";
import { transportSubsidizedCashCost } from "./discounts.ts";

const key = ({ x, y }: TransportCoordinate): string => `${x},${y}`;

export function transportCellLevel(
  state: Pick<TransportSetupState, "cellLevels">,
  routeId: string,
  cell: TransportCoordinate,
): 1 | TransportInfrastructureLevel {
  return state.cellLevels.find((record) => record.routeId === routeId && key(record.cell) === key(cell))?.level ?? 1;
}

export function transportRouteOperationalLevel(
  state: Pick<TransportSetupState, "cellLevels">,
  routeId: string,
  cells: readonly TransportCoordinate[],
): 1 | TransportInfrastructureLevel {
  return Math.min(...cells.map((cell) => transportCellLevel(state, routeId, cell))) as 1 | TransportInfrastructureLevel;
}

function cellMode(state: TransportSetupState, routeId: string, routeMode: TransportMode, cell: TransportCoordinate): TransportMode {
  return state.cellModes.find((record) => record.routeId === routeId && key(record.cell) === key(cell))?.mode ?? routeMode;
}

export type TransportInfrastructureUpgradeOption = Readonly<{
  routeId: string;
  mode: TransportMode;
  cells: readonly TransportCoordinate[];
  fromLevel: 1 | 2;
  toLevel: TransportInfrastructureLevel;
  developmentMoveCost: number;
  cashCostCents: number;
  woodCost: number;
  stoneCost: number;
  ironCost: number;
  affordable: boolean;
  unavailableReason: string | null;
}>;

export function transportInfrastructureUpgradeOptions(
  state: TransportSetupState,
  playerId: string,
): readonly TransportInfrastructureUpgradeOption[] {
  const player = currentTransportPlayer(state);
  if (!player || player.id !== playerId || state.status !== "playing"
    || !TRANSPORT_PRESET_FEATURES[state.config.preset].advancedInfrastructure) return [];
  const options: TransportInfrastructureUpgradeOption[] = [];
  const seen = new Set<string>();
  for (const route of state.routes.filter((candidate) => candidate.ownerId === playerId && candidate.status === "operational")) {
    for (const cell of route.cells) {
      const water = state.map.terrain[cell.y * state.map.width + cell.x] === "water";
      const span = water && route.mode !== "shipping"
        ? state.map.bridgeSpans.find((candidate) => candidate.cells.some((spanCell) => key(spanCell) === key(cell))) : null;
      const cells = span?.cells ?? [cell];
      const structureKey = `${route.id}:${cells.map(key).sort().join("|")}`;
      if (seen.has(structureKey) || cells.some((candidate) => !route.cells.some((routeCell) => key(routeCell) === key(candidate)))) continue;
      seen.add(structureKey);
      const modes = new Set(cells.map((candidate) => cellMode(state, route.id, route.mode, candidate)));
      const levels = new Set(cells.map((candidate) => transportCellLevel(state, route.id, candidate)));
      if (modes.size !== 1 || levels.size !== 1) continue;
      const mode = [...modes][0]!;
      const fromLevel = [...levels][0]!;
      if (fromLevel !== 1 && fromLevel !== 2) continue;
      const toLevel = (fromLevel + 1) as TransportInfrastructureLevel;
      const count = cells.length;
      const cashCostCents = transportSubsidizedCashCost(
        state,
        playerId,
        count * TRANSPORT_RULES.infrastructureUpgradeCashCentsPerCell,
      );
      const woodCost = mode === "shipping" ? count * TRANSPORT_RULES.shippingUpgradeWoodPerCell : 0;
      const stoneCost = mode === "road" ? count * TRANSPORT_RULES.roadUpgradeStonePerCell
        : mode === "rail" ? count * TRANSPORT_RULES.railUpgradeStonePerCell : 0;
      const ironCost = mode === "rail" ? count * TRANSPORT_RULES.railUpgradeIronPerCell
        : mode === "shipping" ? count * TRANSPORT_RULES.shippingUpgradeIronPerCell : 0;
      let unavailableReason: string | null = null;
      if (state.turnAllowances.developmentMoves + count > 6) unavailableReason = "Not enough development moves remain";
      else if (player.cashCents < cashCostCents) unavailableReason = "Not enough fictional cash";
      else if (player.materials.wood < woodCost || player.materials.stone < stoneCost || player.materials.iron < ironCost) {
        unavailableReason = "Not enough upgrade materials";
      }
      options.push({ routeId: route.id, mode, cells, fromLevel, toLevel, developmentMoveCost: count,
        cashCostCents, woodCost, stoneCost, ironCost, affordable: unavailableReason === null, unavailableReason });
    }
  }
  return options;
}

export function upgradeTransportInfrastructure(
  state: TransportSetupState,
  playerId: string,
  routeId: string,
  cells: readonly TransportCoordinate[],
): TransportSetupState {
  assertTransportRouteUnlocked(state, routeId);
  const requested = cells.map(key).sort().join("|");
  const option = transportInfrastructureUpgradeOptions(state, playerId).find((candidate) => candidate.routeId === routeId
    && candidate.cells.map(key).sort().join("|") === requested);
  if (!option) throw new Error("Those infrastructure cells are not eligible for an upgrade");
  if (!option.affordable) throw new Error(option.unavailableReason ?? "That infrastructure cannot be upgraded");
  const upgradedKeys = new Set(option.cells.map(key));
  const retained = state.cellLevels.filter((record) => record.routeId !== routeId || !upgradedKeys.has(key(record.cell)));
  const records: readonly TransportCellLevelRecord[] = option.cells.map((cell) => ({ routeId, cell, level: option.toLevel }));
  return validateTransportSetupState({
    ...state,
    players: state.players.map((player) => player.id === playerId ? {
      ...player,
      cashCents: player.cashCents - option.cashCostCents,
      materials: {
        wood: player.materials.wood - option.woodCost,
        stone: player.materials.stone - option.stoneCost,
        iron: player.materials.iron - option.ironCost,
      },
    } : player),
    cellLevels: [...retained, ...records],
    turnAllowances: { ...state.turnAllowances, developmentMoves: state.turnAllowances.developmentMoves + option.developmentMoveCost },
    events: [...state.events, {
      type: "route-cells-upgraded",
      playerId,
      turnNumber: state.turnNumber,
      routeId,
      mode: option.mode,
      cells: option.cells,
      fromLevel: option.fromLevel,
      toLevel: option.toLevel,
      developmentMoveCost: option.developmentMoveCost,
      cashCostCents: option.cashCostCents,
      woodCost: option.woodCost,
      stoneCost: option.stoneCost,
      ironCost: option.ironCost,
    }],
  });
}
