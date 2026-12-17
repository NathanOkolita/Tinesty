import {
  assertTransportConstructionAllowed,
  TRANSPORT_PRESET_FEATURES,
  TRANSPORT_RULES,
  currentTransportPlayer,
  validateTransportSetupState,
  type TransportBridgeSpan,
  type TransportSetupState,
} from "./domain.ts";
import { validateTransportRouteRecord, type TransportCoordinate, type TransportRouteRecord } from "./routes.ts";
import {
  occupiedTransportCellKeys,
  projectTransportInfrastructure,
  type TransportCompetitorCrossingRecord,
  type TransportInfrastructureAxis,
} from "./infrastructure.ts";
import { transportSubsidizedCashCost } from "./discounts.ts";
import {
  consumeTransportConstructionCardPlacements,
  type TransportConstructionAllowanceSource,
} from "./constructionCards.ts";

const key = ({ x, y }: TransportCoordinate) => `${x},${y}`;
const distance = (left: TransportCoordinate, right: TransportCoordinate) => Math.abs(left.x - right.x) + Math.abs(left.y - right.y);

function orderedSpanCells(span: TransportBridgeSpan): readonly TransportCoordinate[] {
  const horizontal = new Set(span.cells.map(({ y }) => y)).size === 1;
  return [...span.cells].sort((left, right) => horizontal ? left.x - right.x : left.y - right.y);
}

function spanApproaches(span: TransportBridgeSpan): readonly [TransportCoordinate, TransportCoordinate] {
  const cells = orderedSpanCells(span);
  const first = cells[0]!;
  const last = cells.at(-1)!;
  const horizontal = first.y === last.y;
  return horizontal
    ? [{ x: first.x - 1, y: first.y }, { x: last.x + 1, y: last.y }]
    : [{ x: first.x, y: first.y - 1 }, { x: last.x, y: last.y + 1 }];
}

function routeTerminalTouches(route: TransportRouteRecord, approach: TransportCoordinate): boolean {
  const terminal = route.cells.find((cell) => key(cell) === key(approach));
  if (!terminal) return false;
  const routeNeighbors = route.cells.filter((cell) => key(cell) !== key(terminal) && distance(cell, terminal) === 1).length;
  const endpointNeighbors = [route.origin, route.destination].filter((endpoint) => endpoint && distance(endpoint, terminal) === 1).length;
  return routeNeighbors + endpointNeighbors === 1;
}

export type TransportBridgeOption = Readonly<{
  spanId: string;
  routeId: string;
  cells: readonly TransportCoordinate[];
  fromApproach: TransportCoordinate;
  toApproach: TransportCoordinate;
  routeTileCost: number;
  placementAllowanceCost: number;
  cashCostCents: number;
  stoneCost: number;
  ironCost: number;
  shippingCrossings: readonly TransportCompetitorCrossingRecord[];
  affordable: boolean;
  unavailableReason: string | null;
}>;

export function transportBridgeOptions(
  state: TransportSetupState,
  playerId: string,
  allowanceSource: TransportConstructionAllowanceSource = "normal",
): readonly TransportBridgeOption[] {
  const player = currentTransportPlayer(state);
  if (!player || player.id !== playerId || state.status !== "playing") return [];
  const occupied = occupiedTransportCellKeys(state.routes, state.crossings);
  const infrastructure = projectTransportInfrastructure(state.routes, state.crossings, state.cellModes);
  const townCells = new Set(state.map.towns.map(key));
  const resourcesEnabled = TRANSPORT_PRESET_FEATURES[state.config.preset].resources;
  const options: TransportBridgeOption[] = [];

  for (const span of state.map.bridgeSpans) {
    const orderedCells = orderedSpanCells(span);
    const bridgeAxis: TransportInfrastructureAxis = orderedCells[0]!.y === orderedCells.at(-1)!.y ? "horizontal" : "vertical";
    const shippingLayers = orderedCells.flatMap((cell) => {
      const layers = infrastructure.get(key(cell)) ?? [];
      if (layers.length === 0) return [];
      if (layers.length !== 1 || layers[0]!.mode !== "shipping" || layers[0]!.crossingRole !== "none") return [null];
      const directions = new Set(layers[0]!.directions);
      const axis: TransportInfrastructureAxis | null = directions.has("east") && directions.has("west") && directions.size === 2
        ? "horizontal"
        : directions.has("north") && directions.has("south") && directions.size === 2 ? "vertical" : null;
      if (!axis || axis === bridgeAxis) return [null];
      return [{ cell, routeId: layers[0]!.routeId }];
    });
    if (shippingLayers.some((layer) => layer === null)) continue;
    const approaches = spanApproaches(span);
    for (const [fromApproach, toApproach] of [[approaches[0], approaches[1]], [approaches[1], approaches[0]]] as const) {
      if (occupied.has(key(toApproach)) || townCells.has(key(toApproach))) continue;
      for (const route of state.routes) {
        if (route.ownerId !== playerId || (route.mode !== "road" && route.mode !== "rail") || route.status !== "unfinished"
          || !routeTerminalTouches(route, fromApproach)) continue;
        const routeTileCost = span.cells.length;
        const placementAllowanceCost = routeTileCost * TRANSPORT_RULES.bridgePlacementAllowancesPerWaterCell;
        const directRail = route.mode === "rail";
        const cashCostCents = transportSubsidizedCashCost(state, playerId, routeTileCost * (
          TRANSPORT_RULES.bridgeCashCentsPerWaterCell
          + (directRail ? TRANSPORT_RULES.railConversionCashCentsPerCell : 0)
        ));
        const stoneCost = resourcesEnabled ? routeTileCost * (TRANSPORT_RULES.bridgeStonePerWaterCell
          + (directRail ? TRANSPORT_RULES.railConversionStonePerCell : 0)) : 0;
        const ironCost = resourcesEnabled ? routeTileCost * (TRANSPORT_RULES.bridgeIronPerWaterCell
          + (directRail ? TRANSPORT_RULES.railConversionIronPerCell : 0)) : 0;
        const shippingCrossings = shippingLayers.map((layer): TransportCompetitorCrossingRecord => ({
          id: `shipping-bridge:${span.id}:${route.id}:${layer!.cell.x},${layer!.cell.y}`,
          cell: layer!.cell,
          underRouteId: layer!.routeId,
          overRouteId: route.id,
          overAxis: bridgeAxis,
        }));
        let unavailableReason: string | null = null;
        if (allowanceSource === "card" && (!state.activeConstructionCard
          || state.activeConstructionCard.playerId !== playerId || state.activeConstructionCard.turnNumber !== state.turnNumber
          || state.activeConstructionCard.placementsUsed + placementAllowanceCost > state.activeConstructionCard.placementLimit)) {
          unavailableReason = "The construction card does not have enough placements remaining";
        } else if (allowanceSource === "normal" && state.turnAllowances.primaryActionUsed && state.turnAllowances.constructionPlacements === 0) unavailableReason = "Construction requires the turn's primary action";
        else if (allowanceSource === "normal" && state.turnAllowances.constructionPlacements + placementAllowanceCost > TRANSPORT_RULES.maximumConstructionPlacements) unavailableReason = "Not enough construction placements remain";
        else if (player.routeTiles < routeTileCost) unavailableReason = "Not enough route tiles";
        else if (player.cashCents < cashCostCents) unavailableReason = "Not enough fictional cash";
        else if (player.materials.stone < stoneCost || player.materials.iron < ironCost) unavailableReason = "Not enough stone and iron";
        options.push({ spanId: span.id, routeId: route.id, cells: orderedCells, fromApproach, toApproach,
          routeTileCost, placementAllowanceCost, cashCostCents, stoneCost, ironCost,
          shippingCrossings,
          affordable: unavailableReason === null, unavailableReason });
      }
    }
  }
  return options;
}

export function buildTransportBridge(
  state: TransportSetupState,
  playerId: string,
  spanId: string,
  routeId: string,
  allowanceSource: TransportConstructionAllowanceSource = "normal",
): TransportSetupState {
  assertTransportConstructionAllowed(state, playerId);
  const option = transportBridgeOptions(state, playerId, allowanceSource).find((candidate) => candidate.spanId === spanId && candidate.routeId === routeId);
  if (!option) throw new Error("That bridge is not connected to an eligible unfinished road");
  if (!option.affordable) throw new Error(option.unavailableReason ?? "That bridge cannot be built");
  const existing = state.routes.find(({ id }) => id === routeId)!;
  const cells = distance(option.fromApproach, option.cells[0]!) === 1
    ? option.cells : [...option.cells].reverse();
  const route = validateTransportRouteRecord({ ...existing, cells: [...existing.cells, ...cells] });
  const activeConstructionCard = allowanceSource === "card"
    ? consumeTransportConstructionCardPlacements(state.activeConstructionCard!, option.placementAllowanceCost, false)
    : state.activeConstructionCard;
  const next: TransportSetupState = {
    ...state,
    activeConstructionCard,
    players: state.players.map((player) => player.id === playerId ? {
      ...player,
      cashCents: player.cashCents - option.cashCostCents,
      routeTiles: player.routeTiles - option.routeTileCost,
      materials: {
        ...player.materials,
        stone: player.materials.stone - option.stoneCost,
        iron: player.materials.iron - option.ironCost,
      },
    } : player),
    routes: state.routes.map((candidate) => candidate.id === routeId ? route : candidate),
    crossings: [...state.crossings, ...option.shippingCrossings],
    turnAllowances: allowanceSource === "card" ? state.turnAllowances : {
      ...state.turnAllowances,
      primaryActionUsed: true,
      constructionPlacements: state.turnAllowances.constructionPlacements + option.placementAllowanceCost,
    },
    events: [...state.events, {
      type: "bridge-built", playerId, turnNumber: state.turnNumber, route, spanId,
      allowanceSource,
      shippingCrossings: option.shippingCrossings,
      routeTileCost: option.routeTileCost, placementAllowanceCost: option.placementAllowanceCost,
      cashCostCents: option.cashCostCents, stoneCost: option.stoneCost, ironCost: option.ironCost,
    }],
  };
  return validateTransportSetupState(next);
}
