import type { TransportEvent, TransportSetupState } from "./domain.ts";
import type { TransportRouteEndpoint, TransportRouteRecord } from "./routes.ts";

function endpointName(endpoint: TransportRouteEndpoint | null, state: Pick<TransportSetupState, "map">): string {
  if (!endpoint) return "unfinished";
  if (endpoint.kind === "town") return state.map.towns.find(({ id }) => id === endpoint.id)?.name ?? "unknown town";
  return "distribution center";
}

export function describeTransportRoute(
  route: TransportRouteRecord,
  state: Pick<TransportSetupState, "players" | "map" | "cellModes" | "cellLevels" | "protectedCells">,
): string {
  const owner = state.players.find(({ id }) => id === route.ownerId)?.name ?? "Unknown owner";
  const railCells = route.cells.filter((cell) => state.cellModes.some((record) => record.routeId === route.id
    && record.mode === "rail" && record.cell.x === cell.x && record.cell.y === cell.y)).length;
  const tiles = route.mode === "shipping"
    ? `${route.cells.length} shipping ${route.cells.length === 1 ? "tile" : "tiles"}`
    : route.mode === "rail" || (railCells === route.cells.length && route.cells.length > 0)
    ? `${route.cells.length} rail ${route.cells.length === 1 ? "tile" : "tiles"}`
    : railCells > 0 ? `${railCells}/${route.cells.length} cells converted to rail`
      : `${route.cells.length} road ${route.cells.length === 1 ? "tile" : "tiles"}`;
  const lineage = route.absorbedRouteIds.length > 0
    ? ` · joined from ${route.absorbedRouteIds.length + 1} roads`
    : "";
  const protectedCount = route.cells.filter((cell) => state.protectedCells.some((record) => record.routeId === route.id
    && record.cell.x === cell.x && record.cell.y === cell.y)).length;
  const protection = protectedCount === route.cells.length && route.cells.length > 0
    ? " · fully protected"
    : protectedCount > 0 ? ` · ${protectedCount}/${route.cells.length} protected` : "";
  const level = Math.min(...route.cells.map((cell) => state.cellLevels.find((record) => record.routeId === route.id
    && record.cell.x === cell.x && record.cell.y === cell.y)?.level ?? 1));
  const tier = level > 1 ? ` · level ${level}` : "";
  return `${owner}: ${endpointName(route.origin, state)} → ${endpointName(route.destination, state)} · ${tiles}${tier} · ${route.status}${lineage}${protection}`;
}

export function describeTransportEvent(event: TransportEvent, state: Pick<TransportSetupState, "players" | "map">): string {
  const player = state.players.find(({ id }) => id === event.playerId)?.name ?? "A player";
  switch (event.type) {
    case "starting-village-selected": {
      const town = state.map.towns.find(({ id }) => id === event.townId)?.name ?? "a starting village";
      return `${player} selected ${town}`;
    }
    case "route-tiles-bought": return `${player} bought ${event.quantity} route ${event.quantity === 1 ? "tile" : "tiles"}`;
    case "route-tiles-sold": return `${player} sold ${event.quantity} route ${event.quantity === 1 ? "tile" : "tiles"}`;
    case "materials-bought": return `${player} bought ${event.quantity} ${event.material}`;
    case "materials-sold": return `${player} sold ${event.quantity} ${event.material}`;
    case "action-card-drawn": return `${player} drew an action card`;
    case "action-card-railway-conversion-played": return `${player} played Railway Conversion on a completed route`;
    case "action-card-route-security-played": return `${player} played Route Security on a completed route`;
    case "action-card-production-boom-played": return `${player} played Production Boom for ${event.collections} ${event.collections === 1 ? "collection" : "collections"}`;
    case "action-card-construction-subsidy-played": return `${player} played Construction Subsidy for ${event.turns} ${event.turns === 1 ? "turn" : "turns"}`;
    case "action-card-construction-played": return `${player} played a ${event.placementLimit}-placement construction card`;
    case "action-card-legal-protection-played": return `${player} activated Legal Protection for ${event.rounds} ${event.rounds === 1 ? "round" : "rounds"}`;
    case "action-card-hostile-lawyer-played": return `${player} initiated ${event.kind === "cease-and-desist" ? "Cease and Desist" : "Production Restriction"}`;
    case "acquisition-initiated": return `${player} initiated ${event.mode === "ordinary" ? "an ordinary acquisition" : event.mode === "hostile-card" ? "a Hostile Takeover" : "a Corporate Takeover"} of a ${event.target}`;
    case "pending-hostile-actions-resolved": return event.blocked
      ? `${player} blocked ${event.actionIds.length} pending hostile ${event.actionIds.length === 1 ? "action" : "actions"}`
      : `${player} resolved ${event.actionIds.length} pending hostile ${event.actionIds.length === 1 ? "action" : "actions"}`;
    case "trade-offer-created": return `${player} published a public trade offer`;
    case "trade-offer-modified": return `${player} modified a public trade offer`;
    case "trade-offer-withdrawn": return `${player} withdrew a public trade offer`;
    case "trade-offer-accepted": return `${player} accepted a public trade offer`;
    case "route-cell-placed": return `${event.absorbedRouteIds.length
      ? `${player} joined two unfinished roads`
      : `${player} placed a road tile${event.route.status === "operational" ? " and completed a route" : ""}`}${event.townReward ? ` · ${event.townReward.milestone}-connection destination reward` : ""}`;
    case "rail-cell-placed": return `${event.absorbedRouteIds.length
      ? `${player} joined two unfinished railways`
      : `${player} placed a railway tile${event.route.status === "operational" ? " and completed a route" : ""}`}${event.townReward ? ` · ${event.townReward.milestone}-connection destination reward` : ""}`;
    case "shipping-cell-placed": return `${event.absorbedRouteIds.length
      ? `${player} joined two unfinished shipping routes`
      : `${player} placed a shipping tile${event.route.status === "operational" ? " and completed a route" : ""}`}${event.townReward ? ` · ${event.townReward.milestone}-connection destination reward` : ""}`;
    case "bridge-built": return `${player} built ${event.routeTileCost === 1 ? "a one-cell" : `a ${event.routeTileCost}-cell`} river bridge${event.shippingCrossings.length ? " over shipping" : ""}`;
    case "competitor-crossing-built": return `${player} crossed a competitor route and joined two roads${event.townReward ? ` · ${event.townReward.milestone}-connection destination reward` : ""}`;
    case "route-infrastructure-repositioned": return `${player} repositioned unfinished ${event.route.mode} infrastructure${event.townReward ? ` · ${event.townReward.milestone}-connection destination reward` : ""}`;
    case "bridge-infrastructure-repositioned": return `${player} repositioned an unfinished ${event.route.mode} bridge`;
    case "route-cells-converted-to-rail": return `${player} converted ${event.cells.length === 1 ? "one route cell" : `${event.cells.length} route cells`} to rail`;
    case "route-cells-protected": return `${player} protected ${event.cells.length === 1 ? "one route cell" : `${event.cells.length} route cells`}`;
    case "route-cells-upgraded": return `${player} upgraded ${event.cells.length === 1 ? "one" : event.cells.length} ${event.mode} ${event.cells.length === 1 ? "cell" : "cells"} to level ${event.toLevel}`;
    case "route-structure-dismantled": return `${player} recovered ${event.cells.length === 1 ? "one route cell" : `${event.cells.length} bridge cells`} and returned ${event.recoveredRouteTiles} ${event.recoveredRouteTiles === 1 ? "tile" : "tiles"}`;
    case "distribution-center-built": return `${player} built a distribution center`;
    case "distribution-center-upgraded": return `${player} upgraded a distribution center to ${event.toTier}`;
    case "distribution-center-decommissioning-started": return `${player} scheduled a distribution center for removal in round ${event.removalRound}`;
    case "distribution-center-removed": return `${player} completed ${event.reason === "immediate" ? "immediate" : event.reason === "notice-expired" ? "scheduled" : "final-round"} distribution-center removal`;
    case "endgame-triggered": return event.reason === "natural"
      ? `${player} triggered the natural final round`
      : `${player} started the ten-round endgame countdown`;
    case "endgame-countdown-seconded": return `${player} seconded the endgame countdown`;
    case "endgame-naturalized": return `${player} completed the final unconnected town and triggered the final round`;
    case "turn-income-collected": {
      const net = event.routeRevenueCents + event.facilityRevenueCents + event.sharedAccessRevenueCents
        + event.foodCashCents + event.overflowCashCents - event.maintenanceCents;
      return `${player} collected turn income · ${net < 0 ? "−" : "+"}$${(Math.abs(net) / 100).toLocaleString()}`;
    }
    case "turn-ended": return `${player} ended turn ${event.turnNumber}`;
  }
}
