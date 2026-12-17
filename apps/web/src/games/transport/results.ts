import type { TransportSetupState } from "./domain.ts";

export type TransportPlayerResultSummary = Readonly<{
  routes: Readonly<{ road: number; rail: number; shipping: number }>;
  totalIncomeCents: number;
  maintenanceCents: number;
  developmentSpendCents: number;
  materialsProduced: Readonly<{ wood: number; stone: number; iron: number }>;
  materialsPurchased: number;
  materialsSold: number;
  cardsUsed: number;
}>;

export function summarizeTransportPlayerResult(
  state: TransportSetupState,
  playerId: string,
): TransportPlayerResultSummary {
  if (!state.players.some(({ id }) => id === playerId)) throw new Error("Transport result player does not exist");
  const routes = { road: 0, rail: 0, shipping: 0 };
  for (const route of state.routes.filter(({ ownerId }) => ownerId === playerId)) {
    if (route.mode === "shipping") routes.shipping += 1;
    else if (route.mode === "rail" || (route.cells.length > 0 && route.cells.every((cell) => state.cellModes.some((record) => record.routeId === route.id
      && record.mode === "rail" && record.cell.x === cell.x && record.cell.y === cell.y)))) routes.rail += 1;
    else routes.road += 1;
  }
  let totalIncomeCents = 0;
  let maintenanceCents = 0;
  let developmentSpendCents = 0;
  const materialsProduced = { wood: 0, stone: 0, iron: 0 };
  let materialsPurchased = 0;
  let materialsSold = 0;
  let cardsUsed = 0;
  for (const event of state.events) {
    if (event.playerId !== playerId) continue;
    if (event.type === "turn-income-collected") {
      totalIncomeCents += event.routeRevenueCents + event.facilityRevenueCents + event.sharedAccessRevenueCents
        + event.foodCashCents + event.overflowCashCents;
      maintenanceCents += event.maintenanceCents;
      materialsProduced.wood += event.materialsProduced.wood;
      materialsProduced.stone += event.materialsProduced.stone;
      materialsProduced.iron += event.materialsProduced.iron;
    } else if (event.type === "materials-bought") materialsPurchased += event.quantity;
    else if (event.type === "materials-sold") materialsSold += event.quantity;
    else if (event.type === "route-cells-converted-to-rail" || event.type === "route-cells-protected"
      || event.type === "route-cells-upgraded" || event.type === "distribution-center-upgraded") {
      developmentSpendCents += event.cashCostCents;
    } else if (event.type.startsWith("action-card-") && event.type !== "action-card-drawn") cardsUsed += 1;
  }
  return { routes, totalIncomeCents, maintenanceCents, developmentSpendCents, materialsProduced, materialsPurchased, materialsSold, cardsUsed };
}
