import {
  multiplyTransportCents,
  TRANSPORT_PRESET_FEATURES,
  TRANSPORT_RULES,
  type TransportSetupState,
} from "./domain.ts";
import type { TransportRouteRecord } from "./routes.ts";

const MATERIAL_STANDARD_VALUE_CENTS = 12_500;
const GENERIC_TILE_STANDARD_VALUE_CENTS = 50_000;

function routeLineage(state: TransportSetupState, route: TransportRouteRecord): ReadonlySet<string> {
  const lineage = new Set<string>();
  const pending = [route.id, route.parentRouteId, ...route.absorbedRouteIds];
  while (pending.length > 0) {
    const id = pending.shift();
    if (!id || lineage.has(id)) continue;
    lineage.add(id);
    const record = state.routes.find((candidate) => candidate.id === id);
    if (record) pending.push(record.parentRouteId, ...record.absorbedRouteIds);
  }
  return lineage;
}

/** Standard basis is intentionally distinct from recoverable actual spend. */
export function transportRouteStandardBasisCents(state: TransportSetupState, routeId: string): number {
  const route = state.routes.find(({ id }) => id === routeId);
  if (!route) throw new Error("Transport route does not exist");
  const lineage = routeLineage(state, route);
  let genericTiles = 0;
  let constructionAndDevelopmentCents = 0;
  let materialUnits = 0;
  const cellKey = ({ x, y }: Readonly<{ x: number; y: number }>) => `${x},${y}`;
  const currentKeys = new Set(route.cells.map(cellKey));
  const constructionEvents = state.events.filter((event) => event.type === "route-cell-placed"
    || event.type === "rail-cell-placed" || event.type === "shipping-cell-placed"
    || event.type === "bridge-built" || event.type === "competitor-crossing-built"
    || event.type === "route-infrastructure-repositioned" || event.type === "bridge-infrastructure-repositioned");
  for (const cell of route.cells) {
    const base = constructionEvents.find((event) => lineage.has(event.route.id)
      && event.route.cells.some((candidate) => cellKey(candidate) === cellKey(cell)));
    if (!base) continue;
    if (base.type === "competitor-crossing-built") {
      genericTiles += base.routeTileCost;
      constructionAndDevelopmentCents += TRANSPORT_RULES.competitorCrossingCashCents;
      materialUnits += base.stoneCost + base.ironCost;
    } else if (base.type === "bridge-built" || base.type === "bridge-infrastructure-repositioned") {
      const spanId = base.type === "bridge-built" ? base.spanId : base.destinationSpanId;
      const spanLength = state.map.bridgeSpans.find(({ id }) => id === spanId)?.cells.length ?? 1;
      genericTiles += 1;
      constructionAndDevelopmentCents += TRANSPORT_RULES.bridgeCashCentsPerWaterCell
        + (base.route.mode === "rail" ? TRANSPORT_RULES.railConversionCashCentsPerCell : 0);
      materialUnits += (base.stoneCost + base.ironCost) / spanLength;
    } else {
      genericTiles += 1;
      if (base.type === "rail-cell-placed") {
        constructionAndDevelopmentCents += TRANSPORT_RULES.railConversionCashCentsPerCell;
        materialUnits += base.stoneCost + base.ironCost;
      } else if (base.type === "shipping-cell-placed") {
        constructionAndDevelopmentCents += TRANSPORT_RULES.shippingPlacementCashCents;
        materialUnits += base.woodCost + base.ironCost;
      } else if (base.type === "route-infrastructure-repositioned") {
        if (base.route.mode === "rail") constructionAndDevelopmentCents += TRANSPORT_RULES.railConversionCashCentsPerCell;
        else if (base.route.mode === "shipping") constructionAndDevelopmentCents += TRANSPORT_RULES.shippingPlacementCashCents;
        materialUnits += base.woodCost + base.stoneCost + base.ironCost;
      }
    }
  }
  for (const event of state.events) {
    if ((event.type === "route-cells-converted-to-rail" || event.type === "route-cells-protected"
      || event.type === "route-cells-upgraded") && lineage.has(event.routeId)) {
      const retained = event.cells.filter((cell) => currentKeys.has(cellKey(cell))).length;
      if (retained === 0) continue;
      constructionAndDevelopmentCents += (event.type === "route-cells-converted-to-rail"
        ? TRANSPORT_RULES.railConversionCashCentsPerCell
        : event.type === "route-cells-protected"
          ? TRANSPORT_RULES.protectionCashCentsPerCell
          : TRANSPORT_RULES.infrastructureUpgradeCashCentsPerCell) * retained;
      if (event.type === "route-cells-converted-to-rail") {
        materialUnits += (event.stoneCost + event.ironCost) * retained / event.cells.length;
      } else if (event.type === "route-cells-upgraded") {
        materialUnits += (event.woodCost + event.stoneCost + event.ironCost) * retained / event.cells.length;
      }
    } else if ((event.type === "action-card-railway-conversion-played"
      || event.type === "action-card-route-security-played") && lineage.has(event.routeId)) {
      const retained = event.cells.filter((cell) => currentKeys.has(cellKey(cell))).length;
      if (event.type === "action-card-railway-conversion-played") {
        constructionAndDevelopmentCents += retained * TRANSPORT_RULES.railConversionCashCentsPerCell;
        if (TRANSPORT_PRESET_FEATURES[state.config.preset].resources) {
          materialUnits += retained * (TRANSPORT_RULES.railConversionStonePerCell + TRANSPORT_RULES.railConversionIronPerCell);
        }
      } else {
        constructionAndDevelopmentCents += retained * TRANSPORT_RULES.protectionCashCentsPerCell;
      }
    }
  }
  return genericTiles * GENERIC_TILE_STANDARD_VALUE_CENTS
    + constructionAndDevelopmentCents
    + materialUnits * MATERIAL_STANDARD_VALUE_CENTS;
}

export function transportRouteAssetValueCents(state: TransportSetupState, routeId: string): number {
  const route = state.routes.find(({ id }) => id === routeId);
  if (!route) throw new Error("Transport route does not exist");
  return multiplyTransportCents(transportRouteStandardBasisCents(state, routeId), route.status === "operational" ? 3 : 1, 2);
}

export function transportFacilityStandardBasisCents(state: TransportSetupState, facilityId: string): number {
  const facility = state.distributionCenters.find(({ id }) => id === facilityId);
  if (!facility) throw new Error("Transport facility does not exist");
  let basis = 0;
  for (const event of state.events) {
    if (event.type === "distribution-center-built" && event.facility.id === facilityId) {
      basis += TRANSPORT_RULES.distributionCenterCashCents
        + (event.woodCost + event.stoneCost + event.ironCost) * MATERIAL_STANDARD_VALUE_CENTS;
    } else if (event.type === "distribution-center-upgraded" && event.facilityId === facilityId) {
      basis += (event.toTier === "terminal" ? TRANSPORT_RULES.terminalUpgradeCashCents : TRANSPORT_RULES.hubUpgradeCashCents)
        + (event.woodCost + event.stoneCost + event.ironCost) * MATERIAL_STANDARD_VALUE_CENTS;
    }
  }
  return basis;
}

export function transportFacilityAssetValueCents(state: TransportSetupState, facilityId: string): number {
  return multiplyTransportCents(transportFacilityStandardBasisCents(state, facilityId), 3, 2);
}

export function transportConnectedTownIds(state: TransportSetupState, playerId: string): readonly string[] {
  const townIds = new Set<string>();
  const player = state.players.find(({ id }) => id === playerId);
  if (!player) throw new Error("Transport score player does not exist");
  if (player.startingVillageId) townIds.add(player.startingVillageId);
  for (const route of state.routes) {
    const owned = route.ownerId === playerId;
    const directlyShared = state.distributionCenters.some((facility) => facility.ownerId === playerId
      && facility.supportingRouteId === route.id);
    if (route.status !== "operational" || (!owned && !directlyShared)) continue;
    for (const endpoint of [route.origin, route.destination]) if (endpoint?.kind === "town") townIds.add(endpoint.id);
  }
  return [...townIds].sort();
}

export type TransportPlayerScore = Readonly<{
  playerId: string;
  networkTowns: number;
  cashCents: number;
  unusedTileValueCents: number;
  materialValueCents: number;
  routeAssetValueCents: number;
  facilityAssetValueCents: number;
  grossWealthCents: number;
}>;

export function calculateTransportPlayerScore(state: TransportSetupState, playerId: string): TransportPlayerScore {
  const player = state.players.find(({ id }) => id === playerId);
  if (!player) throw new Error("Transport score player does not exist");
  const escrow = state.tradeOffers.filter(({ ownerId }) => ownerId === playerId).reduce((total, { give }) => ({
    cashCents: total.cashCents + give.cashCents,
    materialUnits: total.materialUnits + give.wood + give.stone + give.iron,
  }), { cashCents: 0, materialUnits: 0 });
  const unusedTileValueCents = player.routeTiles * GENERIC_TILE_STANDARD_VALUE_CENTS;
  const materialValueCents = (player.materials.wood + player.materials.stone + player.materials.iron)
    * MATERIAL_STANDARD_VALUE_CENTS + escrow.materialUnits * MATERIAL_STANDARD_VALUE_CENTS;
  const routeAssetValueCents = state.routes.filter(({ ownerId }) => ownerId === playerId)
    .reduce((total, route) => total + transportRouteAssetValueCents(state, route.id), 0);
  const facilityAssetValueCents = state.distributionCenters.filter(({ ownerId }) => ownerId === playerId)
    .reduce((total, facility) => total + transportFacilityAssetValueCents(state, facility.id), 0);
  return {
    playerId,
    networkTowns: transportConnectedTownIds(state, playerId).length,
    cashCents: player.cashCents + escrow.cashCents,
    unusedTileValueCents,
    materialValueCents,
    routeAssetValueCents,
    facilityAssetValueCents,
    grossWealthCents: player.cashCents + escrow.cashCents + unusedTileValueCents + materialValueCents
      + routeAssetValueCents + facilityAssetValueCents,
  };
}

export function calculateTransportStandings(state: TransportSetupState): Readonly<{
  scores: readonly TransportPlayerScore[];
  winnerIds: readonly string[];
}> {
  const scores = state.players.map(({ id }) => calculateTransportPlayerScore(state, id));
  const value = (score: TransportPlayerScore) => state.config.victory === "network" ? score.networkTowns : score.grossWealthCents;
  const best = Math.max(...scores.map(value));
  return { scores, winnerIds: scores.filter((score) => value(score) === best).map(({ playerId }) => playerId) };
}
