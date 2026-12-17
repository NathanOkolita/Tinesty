"use client";

import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type WheelEvent,
} from "react";
import { AiOpponentSetup } from "@/components/AiOpponentSetup";
import { AiTurnPanel } from "@/components/AiTurnPanel";
import { useAppState } from "@/components/AppState";
import { CollapsiblePanel } from "@/components/CollapsiblePanel";
import { GeneratedPlayerAvatars } from "@/components/GeneratedPlayerAvatars";
import { LocalHumanHandoffPanel } from "@/components/LocalHumanHandoffPanel";
import { LocalGameLeaveButton } from "@/components/LocalGameLeaveButton";
import { LocalGameResultActions } from "@/components/LocalGameResultActions";
import { LocalSeatSetup } from "@/components/LocalSeatSetup";
import { TinestyGameName } from "@/components/TinestyGameName";
import { TinestyPlayerAvatar } from "@/components/PlayerAvatar";
import { useLocalGameSession } from "@/components/useLocalGameSession";
import { useLocalCareerResults } from "@/components/useLocalCareerResult";
import { generatePlayerIdentities } from "@/lib/playerIdentities";
import {
  acceptTransportTradeOffer,
  buyTransportMaterials,
  buyTransportRouteTiles,
  createTransportMatchConfig,
  calculateTransportRouteEconomy,
  calculateTransportTurnIncome,
  createTransportSetup,
  createTransportTradeOffer,
  currentTransportPlayer,
  drawTransportActionCard,
  endTransportTurn,
  initiateTransportEndgameCountdown,
  modifyTransportTradeOffer,
  playTransportConstructionCard,
  playTransportConstructionSubsidyCard,
  playTransportProductionBoomCard,
  playTransportRailwayConversionCard,
  playTransportRouteSecurityCard,
  playTransportLegalProtectionCard,
  playTransportHostileLawyerCard,
  resolveTransportPendingHostileActions,
  secondTransportEndgameCountdown,
  selectTransportStartingVillage,
  sellTransportRouteTiles,
  transportAllTownsConnected,
  sellTransportMaterials,
  TRANSPORT_DENSITIES,
  TRANSPORT_DENSITY_CONFIG,
  TRANSPORT_GEOGRAPHY_FAMILIES,
  TRANSPORT_PRESETS,
  TRANSPORT_PRESET_FEATURES,
  TRANSPORT_ROUND_CAPS,
  TRANSPORT_RULES,
  TRANSPORT_VICTORIES,
  validateTransportSetupState,
  type TransportDensity,
  type TransportGeographyFamily,
  type TransportMap,
  type TransportPreset,
  type TransportRoundCap,
  type TransportSetupPlayer,
  type TransportSetupState,
  type TransportTradeBundle,
  type TransportVictory,
  withdrawTransportTradeOffer,
} from "@/games/transport/domain";
import {
  canUndoLastTransportConstruction,
  placeTransportRailCell,
  placeTransportRoadCell,
  transportConstructionOptions,
  transportRailConstructionOptions,
  undoLastTransportConstruction,
  type TransportConstructionOption,
} from "@/games/transport/construction";
import {
  buildTransportBridge,
  transportBridgeOptions,
  type TransportBridgeOption,
} from "@/games/transport/bridges";
import {
  buildTransportCompetitorCrossing,
  transportCompetitorCrossingOptions,
  type TransportCompetitorCrossingOption,
} from "@/games/transport/crossings";
import { getTransportCandidateMap } from "@/games/transport/maps";
import { transportTutorialSteps } from "@/games/transport/tutorials";
import {
  describeTransportEvent,
  describeTransportRoute,
} from "@/games/transport/presentation";
import { transportOwnershipPattern } from "@/games/transport/appearance";
import { projectTransportInfrastructure } from "@/games/transport/infrastructure";
import {
  convertTransportRouteCellsToRail,
  transportRailConversionOptions,
} from "@/games/transport/rail";
import {
  placeTransportShippingCell,
  transportShippingOptions,
  type TransportShippingOption,
} from "@/games/transport/shipping";
import {
  protectTransportRouteCells,
  transportProtectionOptions,
} from "@/games/transport/protection";
import {
  transportInfrastructureUpgradeOptions,
  upgradeTransportInfrastructure,
  type TransportInfrastructureUpgradeOption,
} from "@/games/transport/upgrades";
import { calculateTransportStandings } from "@/games/transport/scoring";
import { dismantleTransportInfrastructure } from "@/games/transport/dismantling";
import { transportRecoveryOptions } from "@/games/transport/recovery";
import { decommissionTransportFacility } from "@/games/transport/decommissioning";
import { transportFacilityDecommissionOptions } from "@/games/transport/facilityDecommissioning";
import {
  buildTransportDistributionCenter,
  transportDistributionCenterOptions,
  transportFacilityUpgradeOptions,
  upgradeTransportFacility,
  type TransportDistributionCenterOption,
  type TransportFacilityUpgradeOption,
} from "@/games/transport/facilities";
import { requiresLocalHumanHandoff } from "@/lib/localHumanPlayers";
import { aiPresentationDelay } from "@/lib/aiPresentation";
import { useAiTurnAdvance } from "@/lib/aiTurnAdvance";
import { LOCAL_STORAGE_KEYS } from "@/lib/storageCompatibility";
import {
  localCareerCompletionKey,
  localCareerSeatProfiles,
} from "@/lib/localCareer";
import {
  randomizedAiSeatConfigurations,
  getAiOpponent,
  reconcileAiSeatConfigurations,
} from "@/lib/aiRoster";
import {
  playTransportComputerAction,
  transportComputerActionKey,
} from "@/games/transport/ai";
import { getTransportActionCard } from "@/games/transport/cards";
import type { TransportConstructionAllowanceSource } from "@/games/transport/constructionCards";
import {
  repositionTransportBridge,
  repositionTransportInfrastructure,
  transportBridgeRepositionOptions,
  transportRepositionOptions,
} from "@/games/transport/repositioning";
import { summarizeTransportPlayerResult } from "@/games/transport/results";
import {
  initiateTransportAcquisition,
  quoteTransportFacilityAcquisitions,
  quoteTransportRouteAcquisitions,
  transportAcquisitionContextFromState,
} from "@/games/transport/acquisitions";

const PRESET_DESCRIPTIONS: Record<TransportPreset, string> = {
  pioneer:
    "Current preview: cash-first roads, shipping, rail conversion, and bridges.",
  merchant:
    "Current preview: Pioneer play plus materials, production, and bank trading.",
  dynasty:
    "Advanced infrastructure includes distribution-center branches, terminals, and hubs.",
};

const FAMILY_LABELS: Record<TransportGeographyFamily, string> = {
  "inland-plains": "Inland Plains",
  "river-valley": "River Valley",
  "mountain-pass": "Mountain Pass",
  "coast-islands": "Coast & Islands",
};
const PLAYER_COLORS = [
  "bg-fuchsia-400",
  "bg-amber-300",
  "bg-emerald-400",
  "bg-violet-400",
];
type TransportBoardOverlay =
  | "ownership"
  | "type"
  | "towns"
  | "profitability"
  | "facilities"
  | "resources"
  | "development"
  | "protection";

function transportSaveStatus(game: TransportSetupState) {
  return game.status === "completed"
    ? ("completed" as const)
    : ("active" as const);
}

function TransportMapBoard({
  map,
  setup,
  onTown,
  onCell,
  onRoute,
  legalCells,
  bridgeCells,
  crossingCells,
  shippingCells,
  facilityCells,
  landMode = "road",
  overlay = "ownership",
}: {
  map: TransportMap;
  setup?: TransportSetupState | null;
  onTown?: (townId: string) => void;
  onCell?: (x: number, y: number) => void;
  onRoute?: (routeId: string) => void;
  legalCells?: ReadonlySet<string>;
  bridgeCells?: ReadonlySet<string>;
  crossingCells?: ReadonlySet<string>;
  shippingCells?: ReadonlySet<string>;
  facilityCells?: ReadonlySet<string>;
  landMode?: "road" | "rail";
  overlay?: TransportBoardOverlay;
}) {
  const towns = new Map(map.towns.map((town) => [`${town.x},${town.y}`, town]));
  const routes = new Map(setup?.routes.map((route) => [route.id, route]) ?? []);
  const infrastructure = projectTransportInfrastructure(
    setup?.routes ?? [],
    setup?.crossings ?? [],
    setup?.cellModes ?? [],
  );
  const declaredBridgeCells = new Set(
    map.bridgeSpans.flatMap(({ cells }) =>
      cells.map(({ x, y }) => `${x},${y}`),
    ),
  );
  const selections = new Map(
    setup?.players.flatMap((player, index) =>
      player.startingVillageId
        ? [[player.startingVillageId, index] as const]
        : [],
    ) ?? [],
  );
  const townConnections = new Map(
    map.towns.map((town) => [
      town.id,
      setup?.routes.filter(
        (route) =>
          route.status === "operational" &&
          (route.origin?.id === town.id || route.destination?.id === town.id),
      ).length ?? 0,
    ]),
  );
  const routeEconomies = new Map(
    setup?.routes.map((route) => [
      route.id,
      calculateTransportRouteEconomy(setup, route.id),
    ]) ?? [],
  );
  const facilityCoveredRouteIds = new Set(
    setup?.distributionCenters.flatMap((facility) =>
      setup.routes
        .filter(
          (route) =>
            route.id === facility.supportingRouteId ||
            route.origin?.id === facility.id ||
            route.destination?.id === facility.id,
        )
        .map(({ id }) => id),
    ) ?? [],
  );
  return (
    <div
      className="aspect-square w-full overflow-hidden rounded-xl border border-zinc-700 bg-zinc-950 p-1"
      aria-label={`${map.name} Phase 1 map`}
    >
      <div className="grid h-full w-full grid-cols-[repeat(20,minmax(0,1fr))] grid-rows-[repeat(20,minmax(0,1fr))] gap-px">
        {map.terrain.map((terrain, index) => {
          const x = index % map.width;
          const y = Math.floor(index / map.width);
          const town = towns.get(`${x},${y}`);
          const selectedIndex = town ? selections.get(town.id) : undefined;
          const canSelect = Boolean(
            town &&
            setup?.status === "selecting-villages" &&
            selectedIndex === undefined,
          );
          const physicalLayers = infrastructure.get(`${x},${y}`) ?? [];
          const physicalLayer = physicalLayers[0];
          const route = physicalLayer
            ? routes.get(physicalLayer.routeId)
            : undefined;
          const routePlayerIndex = route
            ? (setup?.players.findIndex(({ id }) => id === route.ownerId) ?? -1)
            : -1;
          const ownerPattern =
            selectedIndex !== undefined
              ? transportOwnershipPattern(selectedIndex)
              : routePlayerIndex >= 0
                ? transportOwnershipPattern(routePlayerIndex)
                : undefined;
          const legal = legalCells?.has(`${x},${y}`) ?? false;
          const bridge = bridgeCells?.has(`${x},${y}`) ?? false;
          const crossing = crossingCells?.has(`${x},${y}`) ?? false;
          const shipping = shippingCells?.has(`${x},${y}`) ?? false;
          const facilityEligible = facilityCells?.has(`${x},${y}`) ?? false;
          const facility = setup?.distributionCenters.find(
            ({ cell }) => cell.x === x && cell.y === y,
          );
          const protectedCell = route
            ? setup?.protectedCells.some(
                (record) =>
                  record.routeId === route.id &&
                  record.cell.x === x &&
                  record.cell.y === y,
              )
            : false;
          const cellLevel = route
            ? (setup?.cellLevels.find(
                (record) =>
                  record.routeId === route.id &&
                  record.cell.x === x &&
                  record.cell.y === y,
              )?.level ?? 1)
            : 1;
          const declaredBridge = declaredBridgeCells.has(`${x},${y}`);
          const routeConnections = physicalLayer?.directions ?? [];
          const economy = route ? routeEconomies.get(route.id) : undefined;
          const routeLevel = route
            ? (setup?.cellLevels.find(
                (record) =>
                  record.routeId === route.id &&
                  record.cell.x === x &&
                  record.cell.y === y,
              )?.level ?? 1)
            : 1;
          const overlayLabel =
            town && overlay === "towns"
              ? String(townConnections.get(town.id) ?? 0)
              : route && overlay === "type"
                ? physicalLayer?.mode === "shipping"
                  ? "S"
                  : physicalLayer?.mode === "rail"
                    ? "R"
                    : "D"
                : route && overlay === "profitability"
                  ? (economy?.revenueCents ?? 0) -
                      (economy?.maintenanceCents ?? 0) >
                    0
                    ? "+"
                    : (economy?.revenueCents ?? 0) -
                          (economy?.maintenanceCents ?? 0) <
                        0
                      ? "−"
                      : "0"
                  : route && overlay === "facilities"
                    ? facilityCoveredRouteIds.has(route.id)
                      ? "DC"
                      : ""
                    : setup && overlay === "resources" && !town
                      ? setup.resources[index]![0]!.toUpperCase()
                      : route && overlay === "development"
                        ? `L${routeLevel}`
                        : route && overlay === "protection"
                          ? protectedCell
                            ? "P"
                            : "−"
                          : "";
          const className = town
            ? `${selectedIndex === undefined ? "bg-white" : PLAYER_COLORS[selectedIndex]} rounded-full ring-1 ring-zinc-950`
            : route
              ? `${PLAYER_COLORS[routePlayerIndex]} rounded-sm ${crossing ? "animate-pulse ring-2 ring-amber-300" : facilityEligible ? "animate-pulse ring-2 ring-fuchsia-300" : "ring-1 ring-white/60"}`
              : terrain === "water"
                ? shipping
                  ? "animate-pulse bg-violet-400 ring-1 ring-violet-100"
                  : bridge
                    ? "animate-pulse bg-cyan-300 ring-1 ring-white"
                    : declaredBridge
                      ? "bg-cyan-700/90 ring-1 ring-cyan-300/70"
                      : "bg-cyan-900/80"
                : legal
                  ? "animate-pulse bg-amber-300/80 ring-1 ring-amber-100"
                  : "bg-emerald-950/70";
          return town ? (
            <button
              key={`${x}-${y}`}
              type="button"
              disabled={!canSelect}
              onClick={() => onTown?.(town.id)}
              title={`${town.name} · ${townConnections.get(town.id) ?? 0} connections`}
              aria-label={`${town.name}, ${townConnections.get(town.id) ?? 0} connections${selectedIndex === undefined ? "" : `, selected by player ${selectedIndex + 1}, ${ownerPattern?.name} pattern`}`}
              style={ownerPattern?.style}
              className={`${className} relative min-h-0 min-w-0 disabled:opacity-100`}
            >
              {overlayLabel && (
                <span
                  aria-hidden="true"
                  className="absolute inset-0 grid place-items-center text-[0.38rem] font-black text-zinc-950"
                >
                  {overlayLabel}
                </span>
              )}
            </button>
          ) : legal || bridge || shipping ? (
            <button
              key={`${x}-${y}`}
              type="button"
              onClick={() => onCell?.(x, y)}
              aria-label={`${shipping ? "Place shipping" : bridge ? `Build ${landMode} bridge` : `Place ${landMode}`} at column ${x + 1}, row ${y + 1}`}
              className={`${className} min-h-0 min-w-0`}
            />
          ) : route ? (
            <button
              key={`${x}-${y}`}
              type="button"
              onClick={() =>
                crossing || facilityEligible
                  ? onCell?.(x, y)
                  : onRoute?.(route.id)
              }
              style={ownerPattern?.style}
              className={`${className} relative min-h-0 min-w-0 ${protectedCell ? "ring-2 ring-emerald-200" : ""}`}
              aria-label={
                crossing
                  ? `Build competitor crossing at column ${x + 1}, row ${y + 1}`
                  : facilityEligible
                    ? `Build distribution center at column ${x + 1}, row ${y + 1}`
                    : `${protectedCell ? "Protected. " : ""}${physicalLayers.length > 1 ? "Competitor crossing. " : ""}Inspect ${physicalLayer?.mode ?? "road"} owned by ${setup?.players[routePlayerIndex]?.name ?? "player"}, ${ownerPattern?.name ?? "solid"} pattern${overlayLabel ? `, overlay ${overlayLabel}` : ""}`
              }
            >
              {physicalLayers.flatMap((layer) =>
                layer.directions.map((direction) => (
                  <span
                    key={`${layer.routeId}-${direction}`}
                    className={`absolute bg-white/90 ${direction === "north" ? "bottom-1/2 left-[41%] h-1/2 w-[18%]" : direction === "south" ? "left-[41%] top-1/2 h-1/2 w-[18%]" : direction === "east" ? "left-1/2 top-[41%] h-[18%] w-1/2" : "right-1/2 top-[41%] h-[18%] w-1/2"}`}
                  />
                )),
              )}
              <span className="absolute inset-[35%] rounded-full bg-white" />
              {physicalLayers.some(({ mode }) => mode === "rail") && (
                <span
                  aria-hidden="true"
                  className="absolute inset-[20%] rotate-45 rounded-sm border-2 border-zinc-950 bg-white/25"
                />
              )}
              {protectedCell && (
                <span
                  aria-hidden="true"
                  className="absolute right-0 top-0 size-[28%] rounded-bl-sm bg-emerald-100"
                />
              )}
              {facility && (
                <span
                  aria-hidden="true"
                  className="absolute inset-[10%] grid place-items-center rounded-sm bg-fuchsia-950 text-[0.4rem] font-black text-white ring-1 ring-fuchsia-200"
                >
                  {facility.tier === "hub"
                    ? "H"
                    : facility.tier === "terminal"
                      ? "T"
                      : "DC"}
                </span>
              )}
              {overlayLabel && !facility && (
                <span
                  aria-hidden="true"
                  className="absolute inset-0 grid place-items-center text-[0.36rem] font-black text-zinc-950 drop-shadow-[0_0_1px_white]"
                >
                  {overlayLabel}
                </span>
              )}
            </button>
          ) : (
            <span
              key={`${x}-${y}`}
              className={`${className} relative`}
              aria-hidden="true"
            >
              {overlayLabel && (
                <span className="absolute inset-0 grid place-items-center text-[0.34rem] font-black text-white/80">
                  {overlayLabel}
                </span>
              )}
            </span>
          );
        })}
      </div>
    </div>
  );
}

function TransportBoardViewport({
  children,
  startingCell,
  selectedCell,
}: {
  children: ReactNode;
  startingCell?: Readonly<{ x: number; y: number }>;
  selectedCell?: Readonly<{ x: number; y: number }>;
}) {
  const { reducedMotion } = useAppState();
  const viewportRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const changeZoom = (next: number) =>
    setZoom(Math.max(1, Math.min(3, Math.round(next * 2) / 2)));
  const jumpTo = (cell: Readonly<{ x: number; y: number }>) => {
    const targetZoom = Math.max(2, zoom);
    setZoom(targetZoom);
    globalThis.requestAnimationFrame(() =>
      globalThis.requestAnimationFrame(() => {
        const viewport = viewportRef.current;
        const board = viewport?.firstElementChild as HTMLElement | null;
        if (!viewport || !board) return;
        viewport.scrollTo({
          left:
            ((cell.x + 0.5) / TRANSPORT_RULES.boardWidth) * board.scrollWidth -
            viewport.clientWidth / 2,
          top:
            ((cell.y + 0.5) / TRANSPORT_RULES.boardHeight) *
              board.scrollHeight -
            viewport.clientHeight / 2,
          behavior: reducedMotion ? "auto" : "smooth",
        });
      }),
    );
  };
  const onWheel = (event: WheelEvent<HTMLDivElement>) => {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    changeZoom(zoom + (event.deltaY < 0 ? 0.5 : -0.5));
  };
  return (
    <section aria-label="Transport board viewport">
      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
        <button
          type="button"
          aria-label="Zoom Transport board out"
          disabled={zoom <= 1}
          onClick={() => changeZoom(zoom - 0.5)}
          className="rounded-lg bg-zinc-800 px-3 py-2 font-black text-white disabled:opacity-35"
        >
          −
        </button>
        <button
          type="button"
          onClick={() => {
            setZoom(1);
            viewportRef.current?.scrollTo({
              left: 0,
              top: 0,
              behavior: reducedMotion ? "auto" : "smooth",
            });
          }}
          className="rounded-lg bg-zinc-800 px-3 py-2 font-bold text-white"
        >
          Fit board
        </button>
        <button
          type="button"
          aria-label="Zoom Transport board in"
          disabled={zoom >= 3}
          onClick={() => changeZoom(zoom + 0.5)}
          className="rounded-lg bg-zinc-800 px-3 py-2 font-black text-white disabled:opacity-35"
        >
          +
        </button>
        <span className="font-bold text-zinc-400">
          {Math.round(zoom * 100)}%
        </span>
        {startingCell && (
          <button
            type="button"
            onClick={() => jumpTo(startingCell)}
            className="rounded-lg bg-cyan-900 px-3 py-2 font-bold text-cyan-100"
          >
            My village
          </button>
        )}
        {selectedCell && (
          <button
            type="button"
            onClick={() => jumpTo(selectedCell)}
            className="rounded-lg bg-violet-900 px-3 py-2 font-bold text-violet-100"
          >
            Selected route
          </button>
        )}
      </div>
      <div
        ref={viewportRef}
        onWheel={onWheel}
        className="max-h-[70dvh] overflow-auto overscroll-contain rounded-xl"
        style={{ touchAction: "pan-x pan-y pinch-zoom" }}
      >
        <div style={{ width: `${zoom * 100}%`, minWidth: `${zoom * 100}%` }}>
          {children}
        </div>
      </div>
      <p className="mt-2 text-[0.7rem] leading-4 text-zinc-500">
        Zoom with the controls or Control/Command + wheel. When zoomed, drag or
        scroll to pan.
      </p>
    </section>
  );
}

function TransportUpgradePanel({
  options,
  onUpgrade,
}: {
  options: readonly TransportInfrastructureUpgradeOption[];
  onUpgrade: (option: TransportInfrastructureUpgradeOption) => void;
}) {
  if (options.length === 0) return null;
  return (
    <section
      aria-label="Dynasty infrastructure development"
      className="mt-3 rounded-2xl bg-amber-950/65 p-4 ring-1 ring-amber-500/60"
    >
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-300">
        Dynasty infrastructure development
      </p>
      <p className="mt-1 text-xs leading-5 text-zinc-400">
        Upgrade one cell or an atomic bridge by one level. Route economics use
        the lowest level across the complete route.
      </p>
      <div className="mt-3 grid gap-2">
        {options.map((option) => (
          <button
            key={`${option.mode}-${option.cells.map(({ x, y }) => `${x},${y}`).join("|")}`}
            type="button"
            disabled={!option.affordable}
            onClick={() => onUpgrade(option)}
            className="rounded-xl bg-amber-700 px-3 py-3 text-left text-xs font-bold text-white disabled:bg-zinc-800 disabled:text-zinc-500"
          >
            <span className="block capitalize">
              Upgrade {option.mode} to level {option.toLevel} ·{" "}
              {option.cells.length === 1
                ? `cell ${option.cells[0]!.x + 1},${option.cells[0]!.y + 1}`
                : `${option.cells.length}-cell bridge`}
            </span>
            <span className="mt-1 block font-normal opacity-80">
              ${(option.cashCostCents / 100).toLocaleString()}
              {option.woodCost ? ` · ${option.woodCost} wood` : ""}
              {option.stoneCost ? ` · ${option.stoneCost} stone` : ""}
              {option.ironCost ? ` · ${option.ironCost} iron` : ""} ·{" "}
              {option.developmentMoveCost} development{" "}
              {option.developmentMoveCost === 1 ? "move" : "moves"}
              {option.unavailableReason ? ` · ${option.unavailableReason}` : ""}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

function TransportProductionBoomPanel({
  setup,
  player,
  perform,
}: {
  setup: TransportSetupState;
  player: TransportSetupPlayer;
  perform: (action: () => TransportSetupState) => void;
}) {
  const cards = player.actionCards.filter(({ cardId }) =>
    getTransportActionCard(cardId)?.id.startsWith("production-boom-"),
  );
  if (
    cards.length === 0 &&
    !setup.productionBooms.some(({ playerId }) => playerId === player.id)
  )
    return null;
  return (
    <CollapsiblePanel title="Production Boom" className="mt-3">
      <p className="mb-3 text-xs leading-5 text-zinc-400">
        Double terrain materials and food cash beginning with your next
        collection. Multiple active booms multiply.
      </p>
      <div className="space-y-2">
        {cards.map((held) => {
          const card = getTransportActionCard(held.cardId)!;
          const eligible =
            held.drawnTurn < setup.turnNumber &&
            !setup.turnAllowances.regularActionCardPlayed;
          return (
            <button
              key={held.cardId}
              type="button"
              disabled={!eligible}
              onClick={() =>
                perform(() =>
                  playTransportProductionBoomCard(
                    setup,
                    player.id,
                    held.cardId,
                  ),
                )
              }
              className="w-full rounded-lg bg-amber-600 px-3 py-2 text-left text-xs font-black text-zinc-950 disabled:bg-zinc-800 disabled:text-zinc-500"
            >
              Play Production Boom · {card.variant}
              {held.drawnTurn >= setup.turnNumber
                ? " · available next turn"
                : ""}
            </button>
          );
        })}
      </div>
      {setup.productionBooms.some(({ playerId }) => playerId === player.id) && (
        <p className="mt-3 rounded-xl bg-amber-950/60 p-3 text-xs text-amber-200">
          Active:{" "}
          {setup.productionBooms
            .filter(({ playerId }) => playerId === player.id)
            .map(
              ({ collectionsRemaining }) =>
                `${collectionsRemaining} ${collectionsRemaining === 1 ? "collection" : "collections"} remaining`,
            )
            .join(" · ")}
        </p>
      )}
    </CollapsiblePanel>
  );
}

function TransportConstructionSubsidyPanel({
  setup,
  player,
  perform,
}: {
  setup: TransportSetupState;
  player: TransportSetupPlayer;
  perform: (action: () => TransportSetupState) => void;
}) {
  const cards = player.actionCards.filter(({ cardId }) =>
    getTransportActionCard(cardId)?.id.startsWith("construction-subsidy-"),
  );
  if (
    cards.length === 0 &&
    !setup.constructionSubsidies.some(({ playerId }) => playerId === player.id)
  )
    return null;
  return (
    <CollapsiblePanel title="Construction Subsidy" className="mt-3">
      <p className="mb-3 text-xs leading-5 text-zinc-400">
        Halve qualifying construction and infrastructure cash costs immediately.
        Materials and extra placement fees are unchanged; multiple subsidies
        stack.
      </p>
      <div className="space-y-2">
        {cards.map((held) => {
          const card = getTransportActionCard(held.cardId)!;
          const eligible =
            held.drawnTurn < setup.turnNumber &&
            !setup.turnAllowances.regularActionCardPlayed;
          return (
            <button
              key={held.cardId}
              type="button"
              disabled={!eligible}
              onClick={() =>
                perform(() =>
                  playTransportConstructionSubsidyCard(
                    setup,
                    player.id,
                    held.cardId,
                  ),
                )
              }
              className="w-full rounded-lg bg-lime-600 px-3 py-2 text-left text-xs font-black text-zinc-950 disabled:bg-zinc-800 disabled:text-zinc-500"
            >
              Play Construction Subsidy · {card.variant}
              {held.drawnTurn >= setup.turnNumber
                ? " · available next turn"
                : ""}
            </button>
          );
        })}
      </div>
      {setup.constructionSubsidies.some(
        ({ playerId }) => playerId === player.id,
      ) && (
        <p className="mt-3 rounded-xl bg-lime-950/60 p-3 text-xs text-lime-200">
          Active:{" "}
          {setup.constructionSubsidies
            .filter(({ playerId }) => playerId === player.id)
            .map(
              ({ turnsRemaining }) =>
                `${turnsRemaining} ${turnsRemaining === 1 ? "turn" : "turns"} remaining`,
            )
            .join(" · ")}
        </p>
      )}
    </CollapsiblePanel>
  );
}

function TransportConstructionCardPanel({
  setup,
  player,
  perform,
  onActivate,
}: {
  setup: TransportSetupState;
  player: TransportSetupPlayer;
  perform: (action: () => TransportSetupState) => void;
  onActivate: () => void;
}) {
  const cards = player.actionCards.filter(({ cardId }) => {
    const id = getTransportActionCard(cardId)?.id;
    return id === "rapid-construction-6" || id === "major-construction-9";
  });
  if (cards.length === 0 && !setup.activeConstructionCard) return null;
  return (
    <CollapsiblePanel title="Construction card" className="mt-3">
      <p className="mb-3 text-xs leading-5 text-zinc-400">
        Rapid and Major Construction provide a separate fee-free placement
        allowance. Cash, materials, and physical route tiles still apply.
        Complete at least one operational route before ending the turn.
      </p>
      <div className="space-y-2">
        {cards.map((held) => {
          const card = getTransportActionCard(held.cardId)!;
          const eligible =
            held.drawnTurn < setup.turnNumber &&
            !setup.turnAllowances.regularActionCardPlayed &&
            !setup.activeConstructionCard;
          return (
            <button
              key={held.cardId}
              type="button"
              disabled={!eligible}
              onClick={() => {
                perform(() =>
                  playTransportConstructionCard(setup, player.id, held.cardId),
                );
                onActivate();
              }}
              className="w-full rounded-lg bg-cyan-600 px-3 py-2 text-left text-xs font-black text-zinc-950 disabled:bg-zinc-800 disabled:text-zinc-500"
            >
              Play {card.name} · {card.variant}
              {held.drawnTurn >= setup.turnNumber
                ? " · available next turn"
                : ""}
            </button>
          );
        })}
      </div>
      {setup.activeConstructionCard && (
        <p className="mt-3 rounded-xl bg-cyan-950/60 p-3 text-xs text-cyan-100">
          Active: {setup.activeConstructionCard.placementsUsed}/
          {setup.activeConstructionCard.placementLimit} placements used ·{" "}
          {setup.activeConstructionCard.completedOperationalRoute
            ? "route-completion requirement met"
            : "complete an operational route before ending the turn"}
        </p>
      )}
    </CollapsiblePanel>
  );
}

function describeTradeBundle(bundle: TransportTradeBundle): string {
  const parts = [
    bundle.cashCents > 0 ? `$${(bundle.cashCents / 100).toLocaleString()}` : "",
  ];
  for (const material of ["wood", "stone", "iron"] as const)
    if (bundle[material] > 0) parts.push(`${bundle[material]} ${material}`);
  return parts.filter(Boolean).join(" + ");
}

function TransportTradePanel({
  setup,
  player,
  perform,
}: {
  setup: TransportSetupState;
  player: TransportSetupPlayer;
  perform: (action: () => TransportSetupState) => void;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState({
    giveCash: 0,
    giveWood: 0,
    giveStone: 0,
    giveIron: 0,
    wantCash: 0,
    wantWood: 0,
    wantStone: 0,
    wantIron: 0,
  });
  const update = (key: keyof typeof draft, value: number) =>
    setDraft((current) => ({ ...current, [key]: Math.max(0, value || 0) }));
  const bundle = (side: "give" | "want"): TransportTradeBundle => ({
    cashCents: Math.round(draft[`${side}Cash`] * 100),
    wood: Math.floor(draft[`${side}Wood`]),
    stone: Math.floor(draft[`${side}Stone`]),
    iron: Math.floor(draft[`${side}Iron`]),
  });
  const reset = () => {
    setEditingId(null);
    setDraft({
      giveCash: 0,
      giveWood: 0,
      giveStone: 0,
      giveIron: 0,
      wantCash: 0,
      wantWood: 0,
      wantStone: 0,
      wantIron: 0,
    });
  };
  const edit = (offer: TransportSetupState["tradeOffers"][number]) => {
    setEditingId(offer.id);
    setDraft({
      giveCash: offer.give.cashCents / 100,
      giveWood: offer.give.wood,
      giveStone: offer.give.stone,
      giveIron: offer.give.iron,
      wantCash: offer.want.cashCents / 100,
      wantWood: offer.want.wood,
      wantStone: offer.want.stone,
      wantIron: offer.want.iron,
    });
  };
  const submit = () => {
    const give = bundle("give");
    const want = bundle("want");
    perform(() =>
      editingId
        ? modifyTransportTradeOffer(setup, player.id, editingId, { give, want })
        : createTransportTradeOffer(setup, player.id, { give, want }),
    );
    reset();
  };
  const ownOffers = setup.tradeOffers.filter(
    ({ ownerId }) => ownerId === player.id,
  );
  const otherOffers = setup.tradeOffers.filter(
    ({ ownerId }) => ownerId !== player.id,
  );
  return (
    <CollapsiblePanel
      title={`Public trades (${setup.tradeOffers.length})`}
      className="mt-3"
    >
      <p className="mb-3 text-xs leading-5 text-zinc-400">
        Cash and materials placed in an offer are reserved immediately. Local
        offers may be created, changed, withdrawn, or accepted only on your
        turn. Publishing and settlement are irreversible.
      </p>
      {otherOffers.length > 0 && (
        <div className="mb-3 space-y-2">
          {otherOffers.map((offer) => (
            <div
              key={offer.id}
              className="rounded-xl bg-cyan-950/45 p-3 text-xs text-cyan-100"
            >
              <p>
                <b>
                  {setup.players.find(({ id }) => id === offer.ownerId)?.name}
                </b>{" "}
                offers {describeTradeBundle(offer.give)}
              </p>
              <p className="mt-1 text-cyan-300">
                Wants {describeTradeBundle(offer.want)} · version{" "}
                {offer.version}
              </p>
              <button
                type="button"
                onClick={() =>
                  perform(() =>
                    acceptTransportTradeOffer(
                      setup,
                      player.id,
                      offer.id,
                      offer.version,
                    ),
                  )
                }
                className="mt-2 w-full rounded-lg bg-cyan-700 px-3 py-2 font-black text-white"
              >
                Accept offer
              </button>
            </div>
          ))}
        </div>
      )}
      {ownOffers.length > 0 && (
        <div className="mb-3 space-y-2">
          {ownOffers.map((offer) => (
            <div
              key={offer.id}
              className="rounded-xl bg-zinc-950/70 p-3 text-xs text-zinc-200"
            >
              <p>You offer {describeTradeBundle(offer.give)}</p>
              <p className="mt-1 text-zinc-400">
                For {describeTradeBundle(offer.want)} · version {offer.version}
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => edit(offer)}
                  className="rounded-lg bg-violet-700 px-3 py-2 font-bold text-white"
                >
                  Modify
                </button>
                <button
                  type="button"
                  onClick={() =>
                    perform(() =>
                      withdrawTransportTradeOffer(setup, player.id, offer.id),
                    )
                  }
                  className="rounded-lg bg-rose-800 px-3 py-2 font-bold text-white"
                >
                  Withdraw
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      {(ownOffers.length < 3 || editingId) && (
        <div className="rounded-xl bg-zinc-950/70 p-3">
          <p className="text-xs font-black uppercase tracking-[0.12em] text-zinc-300">
            {editingId ? "Modify offer" : "Create offer"}
          </p>
          {(["give", "want"] as const).map((side) => (
            <fieldset key={side} className="mt-3">
              <legend className="text-xs font-bold capitalize text-zinc-400">
                {side === "give" ? "You offer" : "You request"}
              </legend>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {(["Cash", "Wood", "Stone", "Iron"] as const).map((asset) => {
                  const field = `${side}${asset}` as keyof typeof draft;
                  return (
                    <label key={field} className="text-xs text-zinc-400">
                      {asset}
                      <input
                        type="number"
                        min="0"
                        step={asset === "Cash" ? "0.01" : "1"}
                        value={draft[field]}
                        onChange={(event) =>
                          update(field, Number(event.target.value))
                        }
                        className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2 py-2 text-sm text-white"
                      />
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ))}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={submit}
              className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-black text-white"
            >
              {editingId ? "Save changes" : "Publish offer"}
            </button>
            <button
              type="button"
              onClick={reset}
              className="rounded-lg bg-zinc-800 px-3 py-2 text-xs font-bold text-white"
            >
              Clear
            </button>
          </div>
        </div>
      )}
      {setup.tradeOffers.length === 0 && (
        <p className="text-sm text-zinc-500">No public offers yet.</p>
      )}
    </CollapsiblePanel>
  );
}

function TransportLawyerCardPanel({
  setup,
  player,
  perform,
}: {
  setup: TransportSetupState;
  player: TransportSetupPlayer;
  perform: (action: () => TransportSetupState) => void;
}) {
  const eligible = player.actionCards.filter(
    ({ cardId, drawnTurn }) =>
      drawnTurn < setup.turnNumber &&
      (getTransportActionCard(cardId)?.id.startsWith("legal-protection-") ||
        getTransportActionCard(cardId)?.id.startsWith(
          "production-restriction-",
        ) ||
        getTransportActionCard(cardId)?.id.startsWith("cease-and-desist-")),
  );
  if (eligible.length === 0) return null;
  return (
    <CollapsiblePanel title="Lawyer card actions" className="mt-3">
      <p className="mb-3 text-xs leading-5 text-zinc-400">
        Protection starts immediately. Hostile lawyer cards become pending and
        the target may respond with one eligible Legal Protection card after
        collecting income.
      </p>
      <div className="space-y-3">
        {eligible.map(({ cardId }) => {
          const card = getTransportActionCard(cardId)!;
          const protection = card.id.startsWith("legal-protection-");
          const disabled = setup.turnAllowances.regularActionCardPlayed;
          return (
            <section
              key={cardId}
              className="rounded-xl bg-violet-950/55 p-3 ring-1 ring-violet-700/50"
            >
              <p className="text-sm font-black text-violet-100">{card.name}</p>
              <p className="mt-1 text-xs text-violet-300">{card.variant}</p>
              {protection ? (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() =>
                    perform(() =>
                      playTransportLegalProtectionCard(
                        setup,
                        player.id,
                        cardId,
                      ),
                    )
                  }
                  className="mt-2 w-full rounded-lg bg-emerald-600 px-3 py-2 text-xs font-black text-white disabled:bg-zinc-800 disabled:text-zinc-500"
                >
                  Activate protection
                </button>
              ) : (
                <div className="mt-2 grid gap-2">
                  {setup.players
                    .filter(({ id }) => id !== player.id)
                    .map((target) => {
                      const protectedTarget = setup.legalProtections.some(
                        ({ playerId }) => playerId === target.id,
                      );
                      return (
                        <button
                          key={target.id}
                          type="button"
                          disabled={disabled || protectedTarget}
                          onClick={() =>
                            perform(() =>
                              playTransportHostileLawyerCard(
                                setup,
                                player.id,
                                target.id,
                                cardId,
                              ),
                            )
                          }
                          className="rounded-lg bg-rose-700 px-3 py-2 text-left text-xs font-black text-white disabled:bg-zinc-800 disabled:text-zinc-500"
                        >
                          Target {target.name}
                          {protectedTarget ? " · protected" : ""}
                        </button>
                      );
                    })}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </CollapsiblePanel>
  );
}

function TransportTutorialPanel({
  preset,
  stepIndex,
  onPrevious,
  onNext,
  onFinish,
}: Readonly<{
  preset: TransportPreset;
  stepIndex: number;
  onPrevious: () => void;
  onNext: () => void;
  onFinish: () => void;
}>) {
  const steps = transportTutorialSteps(preset);
  const step = steps[stepIndex] ?? steps[0]!;
  const last = stepIndex >= steps.length - 1;
  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-xl place-items-center px-4 pb-[var(--tinesty-navigation-offset)] pt-[max(1rem,env(safe-area-inset-top))]">
      <section
        aria-labelledby="transport-tutorial-title"
        className="w-full rounded-3xl border border-cyan-600/70 bg-zinc-950 p-6 shadow-2xl"
      >
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-cyan-300">
          {preset} tutorial · {stepIndex + 1} of {steps.length}
        </p>
        <h1
          id="transport-tutorial-title"
          className="mt-2 text-2xl font-black text-white"
        >
          {step.title}
        </h1>
        <p className="mt-3 text-sm leading-6 text-zinc-300">
          {step.description}
        </p>
        <p className="mt-4 rounded-xl bg-cyan-950/60 p-3 text-sm leading-6 text-cyan-100">
          <b>Remember:</b> {step.remember}
        </p>
        <div className="mt-6 grid grid-cols-2 gap-3">
          <button
            type="button"
            disabled={stepIndex === 0}
            onClick={onPrevious}
            className="rounded-xl bg-zinc-800 px-4 py-3 font-bold text-zinc-200 disabled:text-zinc-600"
          >
            Previous
          </button>
          <button
            type="button"
            onClick={last ? onFinish : onNext}
            className="rounded-xl bg-cyan-600 px-4 py-3 font-black text-white"
          >
            {last ? "Start playing" : "Next"}
          </button>
        </div>
        <button
          type="button"
          onClick={onFinish}
          className="mt-3 w-full rounded-xl px-4 py-2 text-sm font-bold text-zinc-400"
        >
          Skip tutorial
        </button>
      </section>
    </main>
  );
}

export function TransportFoundation() {
  const { aiAnimationSpeed } = useAppState();
  const [playerCount, setPlayerCount] = useState(2);
  const [humanPlayerCount, setHumanPlayerCount] = useState(1);
  const [humanPlayerIdentities, setHumanPlayerIdentities] = useState(() =>
    generatePlayerIdentities(4, () => 0),
  );
  const [aiPlayers, setAiPlayers] = useState(() =>
    randomizedAiSeatConfigurations(4),
  );
  const [preset, setPreset] = useState<TransportPreset>("pioneer");
  const [victory, setVictory] = useState<TransportVictory>("network");
  const [density, setDensity] = useState<TransportDensity>("moderate");
  const [family, setFamily] =
    useState<TransportGeographyFamily>("river-valley");
  const [roundCap, setRoundCap] = useState<TransportRoundCap>(25);
  const [setup, setSetup] = useState<TransportSetupState | null>(null);
  const [actionError, setActionError] = useState("");
  const [pendingConnection, setPendingConnection] =
    useState<TransportConstructionOption | null>(null);
  const [pendingBridge, setPendingBridge] =
    useState<TransportBridgeOption | null>(null);
  const [pendingCrossing, setPendingCrossing] =
    useState<TransportCompetitorCrossingOption | null>(null);
  const [pendingShipping, setPendingShipping] =
    useState<TransportShippingOption | null>(null);
  const [pendingFacility, setPendingFacility] =
    useState<TransportDistributionCenterOption | null>(null);
  const [pendingFacilityUpgrade, setPendingFacilityUpgrade] =
    useState<TransportFacilityUpgradeOption | null>(null);
  const [constructionMode, setConstructionMode] = useState<
    "road" | "rail" | "shipping" | "facility"
  >("road");
  const [constructionAllowanceSource, setConstructionAllowanceSource] =
    useState<TransportConstructionAllowanceSource>("normal");
  const [readyPlayerKey, setReadyPlayerKey] = useState("");
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [routeActionView, setRouteActionView] = useState<
    "details" | "develop" | "acquire" | "recover"
  >("details");
  const [showTurnReview, setShowTurnReview] = useState(false);
  const [boardOverlay, setBoardOverlay] =
    useState<TransportBoardOverlay>("ownership");
  const [guidedTutorialEnabled, setGuidedTutorialEnabled] = useState(() =>
    typeof window === "undefined"
      ? true
      : window.localStorage.getItem(
          LOCAL_STORAGE_KEYS.transportGuidedTutorial,
        ) !== "false",
  );
  const [tutorialStepIndex, setTutorialStepIndex] = useState<number | null>(
    null,
  );
  const {
    activeLocalPlayer,
    localProfiles,
    savedGame,
    ready: saveReady,
    error: saveError,
  } = useLocalGameSession({
    gameId: "transport-tinesty",
    rulesVersion: TRANSPORT_RULES.version,
    game: setup,
    validate: validateTransportSetupState,
    status: transportSaveStatus,
    progressLabel: setup
      ? setup.status === "completed"
        ? `Completed after ${setup.roundNumber} rounds`
        : setup.status === "playing"
          ? `Round ${setup.roundNumber} · Turn ${setup.turnNumber}`
          : `Village ${setup.selectionIndex + 1} of ${setup.players.length}`
      : undefined,
  });
  const config = useMemo(
    () =>
      createTransportMatchConfig({
        playerCount,
        preset,
        victory,
        density,
        roundCap,
      }),
    [density, playerCount, preset, roundCap, victory],
  );
  const map = getTransportCandidateMap(`${family}-${density}`)!;
  const densityConfig = TRANSPORT_DENSITY_CONFIG[density];
  const features = TRANSPORT_PRESET_FEATURES[preset];
  const computerPlayers = reconcileAiSeatConfigurations(
    aiPlayers,
    playerCount - humanPlayerCount,
  );
  const careerResults = useMemo(() => {
    if (!setup || setup.status !== "completed") return null;
    const standings = calculateTransportStandings(setup);
    const humans = setup.players.filter((player) => player.kind === "human");
    const computers = setup.players.filter(
      (player) => player.kind === "computer" && player.aiOpponentId !== null,
    );
    return localCareerSeatProfiles(
      humans.map(({ name }) => name),
      localProfiles,
      activeLocalPlayer.id,
    ).flatMap(({ playerName, profileId }) => {
      const player = humans.find(({ name }) => name === playerName)!;
      const score = standings.scores.find(
        ({ playerId }) => playerId === player.id,
      );
      if (!score) return [];
      const won = standings.winnerIds.includes(player.id);
      return [
        {
          profileId,
          result: {
            gameId: "transport-tinesty",
            completionKey: localCareerCompletionKey("transport-tinesty", setup),
            won,
            personalBest:
              setup.config.victory === "network"
                ? {
                    label: "Most connected towns",
                    value: score.networkTowns,
                    unit: "towns",
                    direction: "max" as const,
                  }
                : {
                    label: "Highest gross wealth",
                    value: score.grossWealthCents / 100,
                    unit: "dollars",
                    direction: "max" as const,
                  },
            achievementIds: won ? ["transport-tinesty:network-leader"] : [],
            opponentIds: computers.map(({ aiOpponentId }) => aiOpponentId!),
            defeatedOpponentIds: won
              ? computers.map(({ aiOpponentId }) => aiOpponentId!)
              : [],
          },
        },
      ];
    });
  }, [activeLocalPlayer.id, localProfiles, setup]);
  useLocalCareerResults(careerResults);
  const setupSelectingPlayerId =
    setup?.status === "selecting-villages"
      ? setup.selectionOrder[setup.selectionIndex]
      : undefined;
  const setupPrivatePlayer =
    setup?.status === "selecting-villages"
      ? setup.players.find(({ id }) => id === setupSelectingPlayerId)
      : setup?.status === "playing"
        ? currentTransportPlayer(setup)
        : undefined;
  const computerTurn = setupPrivatePlayer?.kind === "computer";
  const performComputerAction = useCallback(() => {
    setSetup((current) =>
      current ? playTransportComputerAction(current) : current,
    );
  }, []);
  const advanceComputer = useAiTurnAdvance({
    enabled: Boolean(setup && computerTurn),
    turnKey: setup ? transportComputerActionKey(setup) : "",
    delayMs: aiPresentationDelay(aiAnimationSpeed),
    onAdvance: performComputerAction,
  });

  const setGuidedTutorial = (enabled: boolean) => {
    setGuidedTutorialEnabled(enabled);
    window.localStorage.setItem(
      LOCAL_STORAGE_KEYS.transportGuidedTutorial,
      String(enabled),
    );
    if (enabled) {
      window.localStorage.removeItem(
        LOCAL_STORAGE_KEYS.transportGuidedTutorialSeen,
      );
    } else {
      setTutorialStepIndex(null);
    }
  };

  const finishGuidedTutorial = () => {
    window.localStorage.setItem(
      LOCAL_STORAGE_KEYS.transportGuidedTutorialSeen,
      "true",
    );
    setTutorialStepIndex(null);
  };

  const startCandidate = (replaceCompleted = false) => {
    if (
      saveReady &&
      !replaceCompleted &&
      savedGame &&
      !window.confirm(
        "Start a new Transport Tinesty playtest and replace the saved session?",
      )
    )
      return;
    const seed = new Uint32Array(1);
    globalThis.crypto.getRandomValues(seed);
    setPendingConnection(null);
    setPendingBridge(null);
    setPendingCrossing(null);
    setPendingShipping(null);
    setPendingFacility(null);
    setPendingFacilityUpgrade(null);
    setConstructionMode("road");
    setConstructionAllowanceSource("normal");
    setReadyPlayerKey("");
    setSelectedRouteId(null);
    setShowTurnReview(false);
    if (
      guidedTutorialEnabled &&
      window.localStorage.getItem(
        LOCAL_STORAGE_KEYS.transportGuidedTutorialSeen,
      ) !== "true"
    ) {
      setTutorialStepIndex(0);
    }
    const humanIdentities = humanPlayerIdentities.slice(0, humanPlayerCount);
    const humans = humanIdentities.map((identity, index) => ({
      id: `player-${index + 1}`,
      name: identity.displayName,
      kind: "human" as const,
      identity,
    }));
    const computers = computerPlayers.map((computer, index) => {
      const opponent = getAiOpponent(computer.opponentId)!;
      return {
        id: `player-${humanPlayerCount + index + 1}`,
        name: opponent.name,
        kind: "computer" as const,
        aiOpponentId: opponent.id,
        aiDifficulty: computer.difficulty,
      };
    });
    setSetup(
      createTransportSetup(config, map, [...humans, ...computers], seed[0]!),
    );
  };

  if (setup) {
    const selectingPlayerId = setup.selectionOrder[setup.selectionIndex];
    const selectingPlayer = setup.players.find(
      ({ id }) => id === selectingPlayerId,
    );
    const activePlayer = currentTransportPlayer(setup);
    const privatePlayer =
      setup.status === "selecting-villages" ? selectingPlayer : activePlayer;
    const playerKey =
      setup.status === "selecting-villages"
        ? `village:${setup.selectionIndex}:${selectingPlayerId}`
        : `turn:${setup.turnNumber}:${activePlayer?.id}`;
    const handoffRequired = Boolean(
      privatePlayer &&
      requiresLocalHumanHandoff({
        humanPlayerCount: setup.players.filter(({ kind }) => kind === "human")
          .length,
        activePlayerIsHuman: privatePlayer.kind === "human",
        acknowledged: readyPlayerKey === playerKey,
      }),
    );
    const allowanceSource: TransportConstructionAllowanceSource =
      setup.activeConstructionCard && constructionAllowanceSource === "card"
        ? "card"
        : "normal";
    const constructionOptions = activePlayer
      ? transportConstructionOptions(setup, activePlayer.id, allowanceSource)
      : [];
    const allRailConstructionOptions = activePlayer
      ? transportRailConstructionOptions(
          setup,
          activePlayer.id,
          allowanceSource,
        )
      : [];
    const nextPlacementFee =
      setup.turnAllowances.constructionPlacements >=
      TRANSPORT_RULES.freeConstructionPlacements
        ? TRANSPORT_RULES.additionalPlacementCents
        : 0;
    const railConstructionAffordable = Boolean(
      activePlayer &&
      activePlayer.cashCents >=
        nextPlacementFee + TRANSPORT_RULES.railConversionCashCentsPerCell &&
      (!TRANSPORT_PRESET_FEATURES[setup.config.preset].resources ||
        (activePlayer.materials.stone >=
          TRANSPORT_RULES.railConversionStonePerCell &&
          activePlayer.materials.iron >=
            TRANSPORT_RULES.railConversionIronPerCell)),
    );
    const railConstructionOptions = railConstructionAffordable
      ? allRailConstructionOptions
      : [];
    const allBridgeOptions = activePlayer
      ? transportBridgeOptions(setup, activePlayer.id, allowanceSource)
      : [];
    const bridgeOptions = allBridgeOptions.filter(
      ({ affordable }) => affordable,
    );
    const blockedBridge = allBridgeOptions.find(
      ({ affordable }) => !affordable,
    );
    const allCrossingOptions = activePlayer
      ? transportCompetitorCrossingOptions(
          setup,
          activePlayer.id,
          allowanceSource,
        )
      : [];
    const crossingOptions = allCrossingOptions.filter(
      ({ affordable }) => affordable,
    );
    const blockedCrossing = allCrossingOptions.find(
      ({ affordable }) => !affordable,
    );
    const allShippingOptions = activePlayer
      ? transportShippingOptions(setup, activePlayer.id, allowanceSource)
      : [];
    const shippingOptions = allShippingOptions.filter(
      ({ affordable }) => affordable,
    );
    const blockedShipping = allShippingOptions.find(
      ({ affordable }) => !affordable,
    );
    const allFacilityOptions = activePlayer
      ? transportDistributionCenterOptions(setup, activePlayer.id)
      : [];
    const facilityOptions = allFacilityOptions.filter(
      ({ affordable }) => affordable,
    );
    const blockedFacility = allFacilityOptions.find(
      ({ affordable }) => !affordable,
    );
    const facilityUpgradeOptions = activePlayer
      ? transportFacilityUpgradeOptions(setup, activePlayer.id)
      : [];
    const facilityDecommissionOptions = activePlayer
      ? transportFacilityDecommissionOptions(setup, activePlayer.id)
      : [];
    const legalCells = new Set(
      (constructionMode === "road"
        ? constructionOptions
        : constructionMode === "rail"
          ? railConstructionOptions
          : []
      ).map(({ x, y }) => `${x},${y}`),
    );
    const bridgeCells = new Set(
      (constructionMode === "road" || constructionMode === "rail"
        ? bridgeOptions.filter(
            (option) =>
              setup.routes.find(({ id }) => id === option.routeId)?.mode ===
              constructionMode,
          )
        : []
      ).flatMap(({ cells }) => cells.map(({ x, y }) => `${x},${y}`)),
    );
    const crossingCells = new Set(
      (constructionMode === "road" ? crossingOptions : []).map(
        ({ cell }) => `${cell.x},${cell.y}`,
      ),
    );
    const shippingCells = new Set(
      (constructionMode === "shipping" ? shippingOptions : []).map(
        ({ x, y }) => `${x},${y}`,
      ),
    );
    const facilityCells = new Set(
      (constructionMode === "facility" ? facilityOptions : []).map(
        ({ cell }) => `${cell.x},${cell.y}`,
      ),
    );
    const selectedRoute = setup.routes.find(({ id }) => id === selectedRouteId);
    const selectedRouteAcquisitionQuotes =
      selectedRoute && activePlayer && selectedRoute.ownerId !== activePlayer.id
        ? (["ordinary", "hostile-card", "corporate-card"] as const)
            .map((mode) =>
              quoteTransportRouteAcquisitions(
                setup,
                activePlayer.id,
                mode,
                transportAcquisitionContextFromState(setup),
              ).find(({ routeId }) => routeId === selectedRoute.id)!,
            )
            .filter((quote) => quote.mode === "ordinary" || quote.cardId)
        : [];
    const facilityAcquisitionQuotes = activePlayer
      ? quoteTransportFacilityAcquisitions(
          setup,
          activePlayer.id,
          transportAcquisitionContextFromState(setup),
        ).filter(({ cardId }) => Boolean(cardId))
      : [];
    const activeAcquisitionImmunities = setup.acquisitionImmunities.filter(
      ({ expiresAfterRound }) => expiresAfterRound >= setup.roundNumber,
    );
    const railOptions = activePlayer
      ? transportRailConversionOptions(setup, activePlayer.id)
      : [];
    const selectedRouteRailOptions = selectedRoute
      ? railOptions.filter(({ routeId }) => routeId === selectedRoute.id)
      : [];
    const protectionOptions = activePlayer
      ? transportProtectionOptions(setup, activePlayer.id)
      : [];
    const selectedRouteProtectionOptions = selectedRoute
      ? protectionOptions.filter(({ routeId }) => routeId === selectedRoute.id)
      : [];
    const infrastructureUpgradeOptions = activePlayer
      ? transportInfrastructureUpgradeOptions(setup, activePlayer.id)
      : [];
    const selectedRouteUpgradeOptions = selectedRoute
      ? infrastructureUpgradeOptions.filter(
          ({ routeId }) => routeId === selectedRoute.id,
        )
      : [];
    const recoveryOptions = activePlayer
      ? transportRecoveryOptions(setup, activePlayer.id)
      : [];
    const selectedRouteRecoveryOptions = selectedRoute
      ? recoveryOptions.filter(({ routeId }) => routeId === selectedRoute.id)
      : [];
    const selectedRouteRepositionOptions =
      activePlayer && selectedRoute
        ? transportRepositionOptions(setup, activePlayer.id, selectedRoute.id)
        : [];
    const selectedBridgeRepositionOptions =
      activePlayer && selectedRoute
        ? transportBridgeRepositionOptions(
            setup,
            activePlayer.id,
            selectedRoute.id,
          )
        : [];
    const selectedRouteActionOptions: {
      view: "details" | "develop" | "acquire" | "recover";
      label: string;
    }[] = [{ view: "details", label: "Route" }];
    if (selectedRouteUpgradeOptions.length > 0)
      selectedRouteActionOptions.push({ view: "develop", label: "Develop" });
    if (selectedRouteAcquisitionQuotes.length > 0)
      selectedRouteActionOptions.push({ view: "acquire", label: "Acquire" });
    if (
      selectedRouteRecoveryOptions.length +
        selectedRouteRepositionOptions.length +
        selectedBridgeRepositionOptions.length >
      0
    )
      selectedRouteActionOptions.push({
        view: "recover",
        label: "Move/remove",
      });
    const startingTown = activePlayer?.startingVillageId
      ? setup.map.towns.find(({ id }) => id === activePlayer.startingVillageId)
      : undefined;
    const selectedRouteCell =
      selectedRoute?.cells[Math.floor(selectedRoute.cells.length / 2)];
    const standings = calculateTransportStandings(setup);
    const boardOverlayOptions: {
      value: TransportBoardOverlay;
      label: string;
    }[] = [
      { value: "ownership", label: "Ownership" },
      { value: "type", label: "Type" },
      { value: "towns", label: "Towns" },
      { value: "profitability", label: "Profit" },
      { value: "facilities", label: "DC coverage" },
    ];
    if (TRANSPORT_PRESET_FEATURES[setup.config.preset].resources)
      boardOverlayOptions.push({ value: "resources", label: "Resources" });
    if (setup.config.preset === "dynasty")
      boardOverlayOptions.push({ value: "development", label: "Development" });
    if (TRANSPORT_PRESET_FEATURES[setup.config.preset].protection)
      boardOverlayOptions.push({ value: "protection", label: "Protection" });
    const currentTurnEvents = activePlayer
      ? setup.events.filter(
          (event) =>
            event.playerId === activePlayer.id &&
            "turnNumber" in event &&
            event.turnNumber === setup.turnNumber &&
            event.type !== "turn-income-collected",
        )
      : [];
    const projectedIncome =
      activePlayer && setup.status === "playing"
        ? calculateTransportTurnIncome(setup, activePlayer.id)
        : null;
    const projectedIncomeNetCents = projectedIncome
      ? projectedIncome.routeRevenueCents +
        projectedIncome.facilityRevenueCents +
        projectedIncome.sharedAccessRevenueCents +
        projectedIncome.foodCashCents +
        projectedIncome.overflowCashCents -
        projectedIncome.maintenanceCents
      : 0;
    const perform = (action: () => TransportSetupState) => {
      try {
        setSetup(action());
        setPendingConnection(null);
        setPendingBridge(null);
        setPendingCrossing(null);
        setPendingShipping(null);
        setPendingFacility(null);
        setPendingFacilityUpgrade(null);
        setShowTurnReview(false);
        setActionError("");
      } catch (error) {
        setActionError(
          error instanceof Error
            ? error.message
            : "That action could not be completed",
        );
      }
    };
    const chooseConstructionMode = (
      mode: "road" | "rail" | "shipping" | "facility",
    ) => {
      setConstructionMode(mode);
      setPendingConnection(null);
      setPendingBridge(null);
      setPendingCrossing(null);
      setPendingShipping(null);
      setPendingFacility(null);
    };
    const compactTurnDock =
      setup.status === "selecting-villages" ? (
        <section className="rounded-2xl bg-cyan-950/70 p-3 ring-1 ring-cyan-700/60">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-cyan-300">
            Starting village {setup.selectionIndex + 1} of{" "}
            {setup.players.length}
          </p>
          <p className="mt-1 text-sm font-black text-white">
            {selectingPlayer?.name}, tap any unclaimed town
          </p>
        </section>
      ) : activePlayer ? (
        <section
          aria-label="Current turn actions"
          className="rounded-2xl bg-cyan-950/70 p-3 ring-1 ring-cyan-700/60"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[0.65rem] font-bold uppercase tracking-[0.16em] text-cyan-300">
                Round {setup.roundNumber} · Turn {setup.turnNumber}
              </p>
              <p className="truncate text-base font-black text-white">
                {activePlayer.name}
              </p>
            </div>
            <p className="shrink-0 text-right text-sm font-black text-emerald-300">
              ${(activePlayer.cashCents / 100).toLocaleString()}
              <span className="block text-[0.65rem] font-normal text-zinc-400">
                {activePlayer.routeTiles} tiles
              </span>
            </p>
          </div>
          <div
            className="mt-2 grid grid-cols-4 gap-1"
            role="group"
            aria-label="Construction mode"
          >
            {(
              [
                ["road", "Road"],
                ["rail", "Rail"],
                ["shipping", "Ship"],
                ["facility", "Center"],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                aria-pressed={constructionMode === mode}
                onClick={() => chooseConstructionMode(mode)}
                className={`rounded-lg px-1 py-2 text-xs font-black ${constructionMode === mode ? "bg-cyan-400 text-zinc-950" : "bg-zinc-950 text-zinc-400"}`}
              >
                {label}
              </button>
            ))}
          </div>
          {setup.activeConstructionCard && constructionMode !== "facility" && (
            <div
              className="mt-2 grid grid-cols-2 gap-1"
              aria-label="Construction allowance"
            >
              <button
                type="button"
                aria-pressed={allowanceSource === "normal"}
                onClick={() => setConstructionAllowanceSource("normal")}
                className={`rounded-lg px-2 py-2 text-[0.65rem] font-black ${allowanceSource === "normal" ? "bg-amber-400 text-zinc-950" : "bg-zinc-950 text-zinc-400"}`}
              >
                Normal {setup.turnAllowances.constructionPlacements}/6
              </button>
              <button
                type="button"
                aria-pressed={allowanceSource === "card"}
                onClick={() => setConstructionAllowanceSource("card")}
                className={`rounded-lg px-2 py-2 text-[0.65rem] font-black ${allowanceSource === "card" ? "bg-cyan-400 text-zinc-950" : "bg-zinc-950 text-zinc-400"}`}
              >
                Card {setup.activeConstructionCard.placementsUsed}/
                {setup.activeConstructionCard.placementLimit}
              </button>
            </div>
          )}
          <p className="mt-2 text-xs leading-5 text-zinc-300">
            {constructionMode === "road"
              ? "Tap an amber space to build a road."
              : constructionMode === "rail"
                ? "Tap an amber space to build rail."
                : constructionMode === "shipping"
                  ? "Tap a violet water space to build shipping."
                  : "Tap a highlighted route space to build a center."}
          </p>
          <div className="mt-2 grid grid-cols-4 gap-1">
            <button
              type="button"
              onClick={() =>
                perform(() => buyTransportRouteTiles(setup, activePlayer.id, 1))
              }
              className="rounded-lg bg-zinc-900 px-1 py-2 text-[0.65rem] font-bold text-white"
            >
              Buy tile
            </button>
            <button
              type="button"
              disabled={Boolean(setup.endgame)}
              onClick={() =>
                perform(() =>
                  sellTransportRouteTiles(setup, activePlayer.id, 1),
                )
              }
              className="rounded-lg bg-zinc-900 px-1 py-2 text-[0.65rem] font-bold text-white disabled:opacity-35"
            >
              Sell tile
            </button>
            <button
              type="button"
              disabled={
                !canUndoLastTransportConstruction(setup, activePlayer.id)
              }
              onClick={() =>
                perform(() =>
                  undoLastTransportConstruction(setup, activePlayer.id),
                )
              }
              className="rounded-lg bg-zinc-900 px-1 py-2 text-[0.65rem] font-bold text-white disabled:opacity-35"
            >
              Undo
            </button>
            <button
              type="button"
              onClick={() => setShowTurnReview(true)}
              className="rounded-lg bg-emerald-600 px-1 py-2 text-[0.65rem] font-black text-white"
            >
              End turn
            </button>
          </div>
          {!setup.endgame &&
            setup.tileBankCount === 0 &&
            !transportAllTownsConnected(setup) && (
              <button
                type="button"
                onClick={() =>
                  perform(() =>
                    initiateTransportEndgameCountdown(setup, activePlayer.id),
                  )
                }
                className="mt-2 w-full rounded-lg bg-amber-500 px-3 py-2 text-xs font-black text-zinc-950"
              >
                Start endgame countdown
              </button>
            )}
        </section>
      ) : null;
    if (tutorialStepIndex !== null) {
      return (
        <TransportTutorialPanel
          preset={setup.config.preset}
          stepIndex={tutorialStepIndex}
          onPrevious={() =>
            setTutorialStepIndex((current) => Math.max(0, (current ?? 0) - 1))
          }
          onNext={() => setTutorialStepIndex((current) => (current ?? 0) + 1)}
          onFinish={finishGuidedTutorial}
        />
      );
    }
    if (computerTurn && privatePlayer)
      return (
        <main className="mx-auto grid min-h-dvh w-full max-w-xl place-items-center px-4 pb-[var(--tinesty-navigation-offset)] pt-[max(1rem,env(safe-area-inset-top))]">
          <AiTurnPanel
            eyebrow={
              setup.status === "selecting-villages"
                ? `Starting village ${setup.selectionIndex + 1}`
                : `Round ${setup.roundNumber} · Turn ${setup.turnNumber}`
            }
            playerName={privatePlayer.name}
            avatarId={privatePlayer.avatarId}
            avatarBackground={privatePlayer.avatarBackground}
            opponentId={privatePlayer.aiOpponentId}
            difficulty={privatePlayer.aiDifficulty}
            description={
              setup.status === "selecting-villages"
                ? "The computer is reviewing the public map and choosing an unclaimed starting village."
                : "The computer uses the same validated construction actions, public board state, costs, and turn limits as a human player."
            }
            onPlayNow={advanceComputer}
          />
        </main>
      );
    if (handoffRequired && privatePlayer)
      return (
        <main className="mx-auto grid min-h-dvh w-full max-w-xl place-items-center px-4 pb-[var(--tinesty-navigation-offset)] pt-[max(1rem,env(safe-area-inset-top))]">
          <LocalHumanHandoffPanel
            eyebrow={
              setup.status === "selecting-villages"
                ? `Starting village ${setup.selectionIndex + 1}`
                : `Round ${setup.roundNumber} · Turn ${setup.turnNumber}`
            }
            playerName={privatePlayer.name}
            description={
              setup.status === "selecting-villages"
                ? "Only this player should choose their starting village."
                : "Only this player should review their private resources and take the turn."
            }
            accent="cyan"
            onConfirm={() => setReadyPlayerKey(playerKey)}
          />
        </main>
      );
    const pendingDefense = activePlayer
      ? setup.pendingHostileActions.filter(
          ({ defenderId }) => defenderId === activePlayer.id,
        )
      : [];
    if (
      setup.status === "playing" &&
      activePlayer &&
      pendingDefense.length > 0
    ) {
      const protectionCards = activePlayer.actionCards.filter(
        ({ cardId, drawnTurn }) =>
          drawnTurn < setup.turnNumber &&
          getTransportActionCard(cardId)?.id.startsWith("legal-protection-"),
      );
      return (
        <main className="mx-auto grid min-h-dvh w-full max-w-xl place-items-center px-4 pb-[var(--tinesty-navigation-offset)] pt-[max(1rem,env(safe-area-inset-top))]">
          <section className="w-full rounded-3xl bg-zinc-950 p-5 ring-1 ring-rose-500/70">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-rose-300">
              Defense opportunity
            </p>
            <h1 className="mt-2 text-2xl font-black text-white">
              {activePlayer.name}, review hostile actions
            </h1>
            <p className="mt-2 text-sm leading-6 text-zinc-300">
              Income has already been collected. Resolve these actions before
              taking any regular action.
            </p>
            <ul className="mt-4 space-y-2">
              {pendingDefense.map((action) => (
                <li
                  key={action.id}
                  className="rounded-xl bg-rose-950/55 p-3 text-sm text-rose-100"
                >
                  {action.category === "lawyer" ? (
                    <>
                      <b>
                        {action.kind === "cease-and-desist"
                          ? "Cease and Desist"
                          : "Production Restriction"}
                      </b>
                      <span className="block text-xs text-rose-300">
                        From{" "}
                        {
                          setup.players.find(
                            ({ id }) => id === action.attackerId,
                          )?.name
                        }{" "}
                        · {action.duration}{" "}
                        {action.kind === "cease-and-desist"
                          ? action.duration === 1
                            ? "turn"
                            : "turns"
                          : action.duration === 1
                            ? "collection"
                            : "collections"}
                      </span>
                    </>
                  ) : (
                    <>
                      <b>
                        {action.mode === "ordinary"
                          ? "Ordinary acquisition"
                          : action.mode === "hostile-card"
                            ? "Hostile Takeover"
                            : "Corporate Takeover"}
                      </b>
                      <span className="block text-xs text-rose-300">
                        From{" "}
                        {
                          setup.players.find(
                            ({ id }) => id === action.attackerId,
                          )?.name
                        }{" "}
                        · {action.target} ·{" "}
                        {action.fixedPriceCents > 0
                          ? `$${(action.fixedPriceCents / 100).toLocaleString()} reserved`
                          : "no cash payment"}
                      </span>
                    </>
                  )}
                </li>
              ))}
            </ul>
            {protectionCards.length > 0 && (
              <div className="mt-4 space-y-2">
                {protectionCards.map(({ cardId }) => (
                  <button
                    key={cardId}
                    type="button"
                    onClick={() =>
                      perform(() =>
                        resolveTransportPendingHostileActions(
                          setup,
                          activePlayer.id,
                          cardId,
                        ),
                      )
                    }
                    className="w-full rounded-xl bg-emerald-500 px-4 py-3 text-sm font-black text-zinc-950"
                  >
                    Use {getTransportActionCard(cardId)?.name} ·{" "}
                    {getTransportActionCard(cardId)?.variant}
                  </button>
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={() =>
                perform(() =>
                  resolveTransportPendingHostileActions(setup, activePlayer.id),
                )
              }
              className="mt-3 w-full rounded-xl bg-rose-700 px-4 py-3 text-sm font-black text-white"
            >
              Accept effects and continue
            </button>
            {actionError && (
              <p
                role="alert"
                className="mt-3 rounded-xl bg-rose-950 p-3 text-sm text-rose-200"
              >
                {actionError}
              </p>
            )}
          </section>
        </main>
      );
    }
    return (
      <main className="mx-auto min-h-dvh w-full max-w-xl px-4 pb-[var(--tinesty-navigation-offset)] pt-[max(1rem,env(safe-area-inset-top))]">
        <header className="rounded-2xl border border-cyan-700/45 bg-zinc-950 p-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h1 className="text-lg font-black text-white">
                {setup.map.name}
              </h1>
              <p className="text-xs text-zinc-500">
                {FAMILY_LABELS[setup.map.family]} · {setup.map.density} ·{" "}
                {setup.map.towns.length} towns
              </p>
            </div>
            <LocalGameLeaveButton
              label="Leave"
              saveError={saveError}
              onLeave={() => {
                setPendingConnection(null);
                setPendingBridge(null);
                setPendingCrossing(null);
                setPendingShipping(null);
                setPendingFacility(null);
                setPendingFacilityUpgrade(null);
                setConstructionMode("road");
                setReadyPlayerKey("");
                setSelectedRouteId(null);
                setSetup(null);
              }}
              className="rounded-lg bg-zinc-800 px-3 py-2 text-xs font-bold text-zinc-200"
            />
          </div>
        </header>
        <div className="mt-3">{compactTurnDock}</div>
        <section className="mt-4 rounded-2xl border border-zinc-800 bg-zinc-900/80 p-3">
          <div className="mb-2 flex items-center justify-between gap-3">
            <label
              htmlFor="transport-board-view"
              className="text-xs font-bold text-zinc-400"
            >
              Board view
            </label>
            <select
              id="transport-board-view"
              value={boardOverlay}
              onChange={(event) =>
                setBoardOverlay(event.target.value as TransportBoardOverlay)
              }
              className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs font-bold text-zinc-200"
            >
              {boardOverlayOptions.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <p className="mb-2 text-xs text-zinc-500">
            {boardOverlay === "ownership"
              ? "Player colors and patterns"
              : boardOverlay === "type"
                ? "D road · R rail · S shipping"
                : boardOverlay === "towns"
                  ? "Completed connections at each town"
                  : boardOverlay === "profitability"
                    ? "+ profitable · 0 neutral or unfinished · − loss"
                    : boardOverlay === "facilities"
                      ? "Routes contributing to a distribution center"
                      : boardOverlay === "resources"
                        ? "W wood · S stone · I iron · F food"
                        : boardOverlay === "development"
                          ? "Current infrastructure level"
                          : "P protected · − unprotected"}
          </p>
          <TransportBoardViewport
            startingCell={startingTown}
            selectedCell={selectedRouteCell}
          >
            <TransportMapBoard
              map={setup.map}
              setup={setup}
              overlay={boardOverlay}
              legalCells={legalCells}
              bridgeCells={bridgeCells}
              crossingCells={crossingCells}
              shippingCells={shippingCells}
              facilityCells={facilityCells}
              landMode={constructionMode === "rail" ? "rail" : "road"}
              onTown={(townId) =>
                perform(() =>
                  selectTransportStartingVillage(
                    setup,
                    selectingPlayerId!,
                    townId,
                  ),
                )
              }
              onRoute={(routeId) => {
                setSelectedRouteId(routeId);
                setRouteActionView("details");
              }}
              onCell={(x, y) => {
                if (!activePlayer) return;
                if (constructionMode === "facility") {
                  const facility = facilityOptions.find(
                    (candidate) =>
                      candidate.cell.x === x && candidate.cell.y === y,
                  );
                  if (!facility) return;
                  setPendingFacility(facility);
                  setPendingConnection(null);
                  setPendingBridge(null);
                  setPendingCrossing(null);
                  setPendingShipping(null);
                  setActionError("");
                  return;
                }
                if (constructionMode === "shipping") {
                  const shipping = shippingOptions.find(
                    (candidate) => candidate.x === x && candidate.y === y,
                  );
                  if (!shipping) return;
                  if (
                    shipping.placementChoices.length > 1 ||
                    shipping.mergeAllowed
                  ) {
                    setPendingShipping(shipping);
                    setPendingConnection(null);
                    setPendingBridge(null);
                    setPendingCrossing(null);
                    setActionError("");
                    return;
                  }
                  perform(() =>
                    placeTransportShippingCell(
                      setup,
                      activePlayer.id,
                      { x, y },
                      {},
                      allowanceSource,
                    ),
                  );
                  return;
                }
                const landOptions =
                  constructionMode === "rail"
                    ? railConstructionOptions
                    : constructionOptions;
                const crossing =
                  constructionMode === "road"
                    ? crossingOptions.find(
                        (candidate) =>
                          candidate.cell.x === x && candidate.cell.y === y,
                      )
                    : undefined;
                if (crossing) {
                  setPendingCrossing(crossing);
                  setPendingBridge(null);
                  setPendingConnection(null);
                  setPendingShipping(null);
                  setActionError("");
                  return;
                }
                const bridge = bridgeOptions.find(
                  (candidate) =>
                    candidate.cells.some(
                      (cell) => cell.x === x && cell.y === y,
                    ) &&
                    setup.routes.find(({ id }) => id === candidate.routeId)
                      ?.mode === constructionMode,
                );
                if (bridge) {
                  setPendingBridge(bridge);
                  setPendingCrossing(null);
                  setPendingConnection(null);
                  setPendingShipping(null);
                  setActionError("");
                  return;
                }
                const option = landOptions.find(
                  (candidate) => candidate.x === x && candidate.y === y,
                );
                if (option && option.routeIds.length > 1) {
                  setPendingConnection(option);
                  setPendingShipping(null);
                  setActionError("");
                  return;
                }
                perform(() =>
                  constructionMode === "rail"
                    ? placeTransportRailCell(
                        setup,
                        activePlayer.id,
                        { x, y },
                        { allowanceSource },
                      )
                    : placeTransportRoadCell(
                        setup,
                        activePlayer.id,
                        { x, y },
                        { allowanceSource },
                      ),
                );
              }}
            />
          </TransportBoardViewport>
        </section>
        {selectedRoute && (
          <section className="mt-3 rounded-2xl bg-violet-950/55 p-3 ring-1 ring-violet-600/50">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-black text-violet-200">
                Selected route{" "}
                {setup.routes.findIndex(({ id }) => id === selectedRoute.id) +
                  1}
              </p>
              <button
                type="button"
                onClick={() => setSelectedRouteId(null)}
                className="rounded-lg bg-zinc-900 px-2 py-1 text-xs font-bold text-zinc-300"
              >
                Close
              </button>
            </div>
            <div
              className="mt-2 flex gap-1 overflow-x-auto"
              aria-label="Selected route actions"
            >
              {selectedRouteActionOptions.map(({ view, label }) => (
                <button
                  key={view}
                  type="button"
                  aria-pressed={routeActionView === view}
                  onClick={() => setRouteActionView(view)}
                  className={`shrink-0 rounded-lg px-3 py-2 text-xs font-black ${routeActionView === view ? "bg-violet-500 text-white" : "bg-zinc-950 text-zinc-400"}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </section>
        )}
        {selectedRoute && activePlayer && routeActionView === "develop" && (
          <TransportUpgradePanel
            options={selectedRouteUpgradeOptions}
            onUpgrade={(option) =>
              perform(() =>
                upgradeTransportInfrastructure(
                  setup,
                  activePlayer.id,
                  option.routeId,
                  option.cells,
                ),
              )
            }
          />
        )}
        {selectedRoute &&
          activePlayer &&
          routeActionView === "acquire" &&
          selectedRouteAcquisitionQuotes.length > 0 && (
            <section
              aria-label="Acquire selected route"
              className="mt-3 rounded-2xl bg-rose-950/65 p-4 ring-1 ring-rose-500/60"
            >
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-rose-300">
                Route acquisition
              </p>
              <p className="mt-1 text-xs leading-5 text-zinc-300">
                Initiating locks this completed route. The owner collects
                income, then may use one eligible Legal Protection card before
                the transfer resolves.
              </p>
              <div className="mt-3 grid gap-2">
                {selectedRouteAcquisitionQuotes.map((quote) => (
                  <button
                    key={quote.mode}
                    type="button"
                    disabled={!quote.eligible}
                    onClick={() => {
                      const label =
                        quote.mode === "ordinary"
                          ? `Reserve $${(quote.priceCents / 100).toLocaleString()} and spend your once-per-match acquisition?`
                          : `Play ${quote.mode === "hostile-card" ? "Hostile" : "Corporate"} Takeover on this route?`;
                      if (window.confirm(label))
                        perform(() =>
                          initiateTransportAcquisition(
                            setup,
                            activePlayer.id,
                            quote.mode,
                            "route",
                            selectedRoute.id,
                          ),
                        );
                    }}
                    className="rounded-xl bg-rose-700 px-3 py-3 text-left text-xs font-black text-white disabled:bg-zinc-800 disabled:text-zinc-500"
                  >
                    <span className="block">
                      {quote.mode === "ordinary"
                        ? `Ordinary acquisition · $${(quote.priceCents / 100).toLocaleString()}`
                        : quote.mode === "hostile-card"
                          ? "Play Hostile Takeover"
                          : "Play Corporate Takeover"}
                    </span>
                    {!quote.eligible && (
                      <span className="mt-1 block font-normal">
                        {quote.unavailableReasons[0]}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </section>
          )}
        {activePlayer && facilityAcquisitionQuotes.length > 0 && (
          <section
            aria-label="Acquire distribution center"
            className="mt-3 rounded-2xl bg-fuchsia-950/65 p-4 ring-1 ring-fuchsia-500/60"
          >
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-fuchsia-300">
              Corporate facility takeover
            </p>
            <p className="mt-1 text-xs leading-5 text-zinc-300">
              Corporate Takeover may claim one competitor distribution center
              reached by your completed direct route.
            </p>
            <div className="mt-3 grid gap-2">
              {facilityAcquisitionQuotes.map((quote) => {
                const facility = setup.distributionCenters.find(
                  ({ id }) => id === quote.facilityId,
                )!;
                const owner = setup.players.find(
                  ({ id }) => id === quote.defenderId,
                )?.name;
                return (
                  <button
                    key={quote.facilityId}
                    type="button"
                    disabled={!quote.eligible}
                    onClick={() => {
                      if (
                        window.confirm(
                          `Play Corporate Takeover on ${owner}'s ${facility.tier} center?`,
                        )
                      )
                        perform(() =>
                          initiateTransportAcquisition(
                            setup,
                            activePlayer.id,
                            "corporate-card",
                            "facility",
                            facility.id,
                          ),
                        );
                    }}
                    className="rounded-xl bg-fuchsia-700 px-3 py-3 text-left text-xs font-black text-white disabled:bg-zinc-800 disabled:text-zinc-500"
                  >
                    <span className="block">
                      {owner} · {facility.tier} · cell {facility.cell.x + 1},
                      {facility.cell.y + 1}
                    </span>
                    {!quote.eligible && (
                      <span className="mt-1 block font-normal">
                        {quote.unavailableReasons[0]}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        )}
        {activeAcquisitionImmunities.length > 0 && (
          <CollapsiblePanel
            title={`Acquisition immunity (${activeAcquisitionImmunities.length})`}
            className="mt-3"
          >
            <ul className="space-y-1 text-xs text-zinc-300">
              {activeAcquisitionImmunities.map((immunity) => {
                const owner = setup.players.find(
                  ({ id }) => id === immunity.ownerId,
                )?.name;
                const routeNumber =
                  immunity.target === "route"
                    ? setup.routes.findIndex(
                        ({ id }) => id === immunity.targetId,
                      ) + 1
                    : 0;
                const facility =
                  immunity.target === "facility"
                    ? setup.distributionCenters.find(
                        ({ id }) => id === immunity.targetId,
                      )
                    : null;
                const targetLabel =
                  immunity.target === "route"
                    ? `route ${routeNumber}`
                    : `${facility?.tier ?? "distribution"} center`;
                return (
                  <li key={`${immunity.target}:${immunity.targetId}`}>
                    {owner}&apos;s {targetLabel} · through round{" "}
                    {immunity.expiresAfterRound}
                  </li>
                );
              })}
            </ul>
          </CollapsiblePanel>
        )}
        {setup.status === "playing" && setup.endgame && (
          <section className="mt-3 rounded-2xl bg-amber-950/70 p-4 ring-1 ring-amber-500/60">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-300">
              Endgame active
            </p>
            <p className="mt-2 text-sm text-zinc-200">
              {setup.endgame.reason === "natural"
                ? `The natural trigger is irreversible. Round ${setup.endgame.finalRound} is the final round.`
                : `The bank is empty. The current countdown schedules round ${setup.endgame.finalRound} as the final round; reductions apply at the next round boundary.`}
            </p>
            {activePlayer &&
              setup.endgame.reason === "countdown" &&
              activePlayer.id !== setup.endgame.initiatorId &&
              !setup.endgame.secondedPlayerIds.includes(activePlayer.id) && (
                <button
                  type="button"
                  onClick={() =>
                    perform(() =>
                      secondTransportEndgameCountdown(setup, activePlayer.id),
                    )
                  }
                  className="mt-3 w-full rounded-xl bg-amber-500 px-3 py-3 text-sm font-black text-zinc-950"
                >
                  Second countdown · reduce two rounds
                </button>
              )}
          </section>
        )}
        {setup.status === "completed" && (
          <section className="mt-4 rounded-2xl bg-emerald-950/70 p-5 text-center ring-1 ring-emerald-500/60">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-300">
              Game complete
            </p>
            <h2 className="mt-2 text-2xl font-black text-white">Great game!</h2>
            <p className="mt-2 text-sm text-zinc-300">
              {setup.endgame
                ? `The ${setup.endgame.reason === "natural" ? "natural final round" : "endgame countdown"} is complete.`
                : `The configured ${setup.config.roundCap}-round limit is complete.`}{" "}
              Exact ties share the victory.
            </p>
            <ol className="mt-4 space-y-2 text-left">
              {[...standings.scores]
                .sort((left, right) =>
                  setup.config.victory === "network"
                    ? right.networkTowns - left.networkTowns
                    : right.grossWealthCents - left.grossWealthCents,
                )
                .map((score, index) => {
                  const player = setup.players.find(
                    ({ id }) => id === score.playerId,
                  )!;
                  const winner = standings.winnerIds.includes(score.playerId);
                  return (
                    <li
                      key={score.playerId}
                      className={`rounded-xl p-3 ${winner ? "bg-amber-400 text-zinc-950" : "bg-zinc-900 text-zinc-200"}`}
                    >
                      <span className="flex items-center gap-2">
                        <TinestyPlayerAvatar
                          playerName={player.name}
                          opponentId={player.aiOpponentId}
                          avatarId={player.avatarId}
                          avatarBackground={player.avatarBackground}
                          className="size-10"
                        />
                        <b>
                          {winner ? "Winner · " : `${index + 1}. `}
                          {player.name}
                        </b>
                      </span>
                      <span className="block text-xs">
                        {setup.config.victory === "network"
                          ? `${score.networkTowns} connected towns`
                          : `$${(score.grossWealthCents / 100).toLocaleString()} gross wealth`}
                      </span>
                    </li>
                  );
                })}
            </ol>
            <div className="mt-4 grid gap-2">
              <LocalGameResultActions
                onRematch={() => startCandidate(true)}
                onChangeSetup={() => setSetup(null)}
              />
            </div>
          </section>
        )}
        {setup.status === "completed" && (
          <CollapsiblePanel title="Final player details" className="mt-3">
            <div className="space-y-3">
              {standings.scores.map((score) => {
                const player = setup.players.find(
                  ({ id }) => id === score.playerId,
                )!;
                const ownedRoutes = setup.routes.filter(
                  ({ ownerId }) => ownerId === player.id,
                );
                const cardsUsed = setup.events.filter(
                  (event) =>
                    event.playerId === player.id &&
                    event.type.startsWith("action-card-") &&
                    event.type !== "action-card-drawn",
                ).length;
                return (
                  <section
                    key={player.id}
                    className="rounded-xl bg-zinc-950/70 p-3"
                  >
                    <div className="flex items-center gap-2">
                      <TinestyPlayerAvatar
                        playerName={player.name}
                        opponentId={player.aiOpponentId}
                        avatarId={player.avatarId}
                        avatarBackground={player.avatarBackground}
                        className="size-10"
                      />
                      <p className="font-black text-white">{player.name}</p>
                    </div>
                    <p className="mt-1 text-xs text-zinc-400">
                      {score.networkTowns} connected towns ·{" "}
                      {ownedRoutes.length} routes ·{" "}
                      {
                        setup.distributionCenters.filter(
                          ({ ownerId }) => ownerId === player.id,
                        ).length
                      }{" "}
                      centers · {cardsUsed} cards used
                    </p>
                    <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <dt className="text-zinc-500">Cash</dt>
                        <dd className="font-bold text-zinc-200">
                          ${(score.cashCents / 100).toLocaleString()}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-zinc-500">Unused tiles</dt>
                        <dd className="font-bold text-zinc-200">
                          ${(score.unusedTileValueCents / 100).toLocaleString()}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-zinc-500">Materials</dt>
                        <dd className="font-bold text-zinc-200">
                          ${(score.materialValueCents / 100).toLocaleString()}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-zinc-500">Routes</dt>
                        <dd className="font-bold text-zinc-200">
                          ${(score.routeAssetValueCents / 100).toLocaleString()}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-zinc-500">Facilities</dt>
                        <dd className="font-bold text-zinc-200">
                          $
                          {(
                            score.facilityAssetValueCents / 100
                          ).toLocaleString()}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-zinc-500">Gross wealth</dt>
                        <dd className="font-black text-amber-200">
                          ${(score.grossWealthCents / 100).toLocaleString()}
                        </dd>
                      </div>
                    </dl>
                  </section>
                );
              })}
            </div>
          </CollapsiblePanel>
        )}
        {setup.status === "completed" && (
          <CollapsiblePanel title="Game activity totals" className="mt-3">
            <div className="space-y-3">
              {setup.players.map((player) => {
                const summary = summarizeTransportPlayerResult(
                  setup,
                  player.id,
                );
                return (
                  <section
                    key={player.id}
                    className="rounded-xl bg-zinc-950/70 p-3"
                  >
                    <p className="font-black text-white">{player.name}</p>
                    <p className="mt-1 text-xs text-zinc-400">
                      {summary.routes.road} road · {summary.routes.rail} rail ·{" "}
                      {summary.routes.shipping} shipping
                    </p>
                    <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <dt className="text-zinc-500">Total income</dt>
                        <dd className="font-bold text-emerald-300">
                          ${(summary.totalIncomeCents / 100).toLocaleString()}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-zinc-500">Maintenance</dt>
                        <dd className="font-bold text-rose-300">
                          ${(summary.maintenanceCents / 100).toLocaleString()}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-zinc-500">Development spend</dt>
                        <dd className="font-bold text-zinc-200">
                          $
                          {(
                            summary.developmentSpendCents / 100
                          ).toLocaleString()}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-zinc-500">Materials produced</dt>
                        <dd className="font-bold text-zinc-200">
                          {summary.materialsProduced.wood +
                            summary.materialsProduced.stone +
                            summary.materialsProduced.iron}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-zinc-500">
                          Materials bought / sold
                        </dt>
                        <dd className="font-bold text-zinc-200">
                          {summary.materialsPurchased} / {summary.materialsSold}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-zinc-500">Cards used</dt>
                        <dd className="font-bold text-zinc-200">
                          {summary.cardsUsed}
                        </dd>
                      </div>
                    </dl>
                  </section>
                );
              })}
            </div>
          </CollapsiblePanel>
        )}
        {pendingShipping && activePlayer && (
          <section
            role="dialog"
            aria-modal="true"
            className="tinesty-above-navigation fixed inset-x-4 z-50 mx-auto max-h-[calc(72dvh-4.75rem)] max-w-xl overflow-y-auto rounded-2xl bg-violet-950 p-4 shadow-2xl ring-1 ring-violet-400/60"
          >
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-violet-300">
              Choose the shipping connection
            </p>
            <p className="mt-2 text-sm text-zinc-200">
              This water cell can continue more than one path. Choose the
              intended route and ports; shipping never branches silently.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {pendingShipping.placementChoices.map((choice, index) => {
                const origin = choice.originTownId
                  ? setup.map.towns.find(({ id }) => id === choice.originTownId)
                      ?.name
                  : null;
                const destination = choice.destinationTownId
                  ? setup.map.towns.find(
                      ({ id }) => id === choice.destinationTownId,
                    )?.name
                  : null;
                const routeNumber = choice.routeId
                  ? setup.routes.findIndex(({ id }) => id === choice.routeId) +
                    1
                  : null;
                return (
                  <button
                    key={`${choice.routeId ?? choice.originTownId}-${choice.destinationTownId ?? "open"}-${index}`}
                    type="button"
                    onClick={() =>
                      perform(() =>
                        placeTransportShippingCell(
                          setup,
                          activePlayer.id,
                          pendingShipping,
                          choice,
                          allowanceSource,
                        ),
                      )
                    }
                    className="rounded-xl bg-violet-600 px-3 py-3 text-sm font-black text-white"
                  >
                    {routeNumber
                      ? `Extend route ${routeNumber}${destination ? ` to ${destination}` : ""}`
                      : `Start at ${origin}${destination ? ` and reach ${destination}` : ""}`}
                  </button>
                );
              })}
              {pendingShipping.mergeAllowed && (
                <button
                  type="button"
                  onClick={() =>
                    perform(() =>
                      placeTransportShippingCell(
                        setup,
                        activePlayer.id,
                        pendingShipping,
                        { mergeRouteIds: pendingShipping.routeIds },
                        allowanceSource,
                      ),
                    )
                  }
                  className="col-span-2 rounded-xl bg-emerald-600 px-3 py-3 text-sm font-black text-white"
                >
                  Join shipping routes
                </button>
              )}
              <button
                type="button"
                onClick={() => setPendingShipping(null)}
                className="col-span-2 rounded-xl bg-zinc-800 px-3 py-3 text-sm font-bold text-zinc-200"
              >
                Cancel
              </button>
            </div>
          </section>
        )}
        {selectedRoute && routeActionView === "details" && (
          <section
            aria-label="Selected route details"
            className="mt-3 rounded-2xl bg-violet-950/65 p-4 ring-1 ring-violet-500/60"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-violet-300">
                  Route details
                </p>
                <p className="mt-2 text-sm leading-6 text-zinc-200">
                  {describeTransportRoute(selectedRoute, setup)}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close route details"
                onClick={() => setSelectedRouteId(null)}
                className="rounded-lg bg-zinc-800 px-3 py-2 text-xs font-bold text-zinc-200"
              >
                Close
              </button>
            </div>
            {selectedRouteRailOptions.length > 0 && activePlayer && (
              <div className="mt-4 border-t border-violet-700/60 pt-4">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-violet-300">
                  Progressive rail conversion
                </p>
                <p className="mt-1 text-xs leading-5 text-zinc-400">
                  Convert one land cell or an entire bridge span. The route
                  keeps road economics until every cell is rail.
                </p>
                <div className="mt-3 grid gap-2">
                  {selectedRouteRailOptions.map((option) => (
                    <button
                      key={option.cells
                        .map(({ x, y }) => `${x},${y}`)
                        .join("|")}
                      type="button"
                      disabled={!option.affordable}
                      onClick={() =>
                        perform(() =>
                          convertTransportRouteCellsToRail(
                            setup,
                            activePlayer.id,
                            option.routeId,
                            option.cells,
                          ),
                        )
                      }
                      className="rounded-xl bg-violet-700 px-3 py-3 text-left text-xs font-bold text-white disabled:bg-zinc-800 disabled:text-zinc-500"
                    >
                      <span className="block">
                        Convert{" "}
                        {option.cells.length === 1
                          ? `cell ${option.cells[0]!.x + 1},${option.cells[0]!.y + 1}`
                          : `${option.cells.length}-cell bridge`}
                      </span>
                      <span className="mt-1 block font-normal opacity-80">
                        ${(option.cashCostCents / 100).toLocaleString()}
                        {option.stoneCost
                          ? ` · ${option.stoneCost} stone · ${option.ironCost} iron`
                          : ""}{" "}
                        · {option.developmentMoveCost} development{" "}
                        {option.developmentMoveCost === 1 ? "move" : "moves"}
                        {option.unavailableReason
                          ? ` · ${option.unavailableReason}`
                          : ""}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            {selectedRouteProtectionOptions.length > 0 && activePlayer && (
              <div className="mt-4 border-t border-emerald-700/60 pt-4">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-300">
                  Route protection
                </p>
                <p className="mt-1 text-xs leading-5 text-zinc-400">
                  Protect one ordinary cell or an entire bridge span. A whole
                  route must be protected for takeover immunity.
                </p>
                <div className="mt-3 grid gap-2">
                  {selectedRouteProtectionOptions.map((option) => (
                    <button
                      key={option.cells
                        .map(({ x, y }) => `${x},${y}`)
                        .join("|")}
                      type="button"
                      disabled={!option.affordable}
                      onClick={() =>
                        perform(() =>
                          protectTransportRouteCells(
                            setup,
                            activePlayer.id,
                            option.routeId,
                            option.cells,
                          ),
                        )
                      }
                      className="rounded-xl bg-emerald-700 px-3 py-3 text-left text-xs font-bold text-white disabled:bg-zinc-800 disabled:text-zinc-500"
                    >
                      <span className="block">
                        Protect{" "}
                        {option.cells.length === 1
                          ? `cell ${option.cells[0]!.x + 1},${option.cells[0]!.y + 1}`
                          : `${option.cells.length}-cell bridge`}
                      </span>
                      <span className="mt-1 block font-normal opacity-80">
                        ${(option.cashCostCents / 100).toLocaleString()} ·{" "}
                        {option.developmentMoveCost} development{" "}
                        {option.developmentMoveCost === 1 ? "move" : "moves"}
                        {option.unavailableReason
                          ? ` · ${option.unavailableReason}`
                          : ""}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}
        {pendingCrossing && activePlayer && (
          <section
            role="dialog"
            aria-modal="true"
            className="tinesty-above-navigation fixed inset-x-4 z-50 mx-auto max-h-[calc(72dvh-4.75rem)] max-w-xl overflow-y-auto rounded-2xl bg-amber-950 p-4 shadow-2xl ring-1 ring-amber-400/60"
          >
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-300">
              Cross the competitor route?
            </p>
            <p className="mt-2 text-sm text-zinc-200">
              Join your two open route ends over the competing route without
              connecting the networks. This uses {pendingCrossing.routeTileCost}{" "}
              route tiles, {pendingCrossing.placementAllowanceCost} construction
              placements, and $
              {(pendingCrossing.cashCostCents / 100).toLocaleString()} fictional
              cash
              {pendingCrossing.stoneCost
                ? ` plus ${pendingCrossing.stoneCost} stone and ${pendingCrossing.ironCost} iron`
                : ""}
              .
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  perform(() =>
                    buildTransportCompetitorCrossing(
                      setup,
                      activePlayer.id,
                      pendingCrossing.cell,
                      pendingCrossing.approachRouteIds,
                      allowanceSource,
                    ),
                  )
                }
                className="rounded-xl bg-amber-500 px-3 py-3 text-sm font-black text-zinc-950"
              >
                Build crossing
              </button>
              <button
                type="button"
                onClick={() => setPendingCrossing(null)}
                className="rounded-xl bg-zinc-800 px-3 py-3 text-sm font-bold text-zinc-200"
              >
                Cancel
              </button>
            </div>
          </section>
        )}
        {pendingBridge && activePlayer && (
          <section
            role="dialog"
            aria-modal="true"
            className="tinesty-above-navigation fixed inset-x-4 z-50 mx-auto max-h-[calc(72dvh-4.75rem)] max-w-xl overflow-y-auto rounded-2xl bg-cyan-950 p-4 shadow-2xl ring-1 ring-cyan-400/60"
          >
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-cyan-300">
              Build bridge atomically?
            </p>
            <p className="mt-2 text-sm text-zinc-200">
              This declared crossing uses {pendingBridge.routeTileCost} route
              tile, {pendingBridge.placementAllowanceCost} construction
              placements, and $
              {(pendingBridge.cashCostCents / 100).toLocaleString()} fictional
              cash
              {pendingBridge.stoneCost
                ? ` plus ${pendingBridge.stoneCost} stone and ${pendingBridge.ironCost} iron`
                : ""}
              . Either the full bridge is built or nothing changes.
              {pendingBridge.shippingCrossings.length > 0
                ? " It crosses the existing shipping lane without changing that route or adding a fee."
                : ""}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  perform(() =>
                    buildTransportBridge(
                      setup,
                      activePlayer.id,
                      pendingBridge.spanId,
                      pendingBridge.routeId,
                      allowanceSource,
                    ),
                  )
                }
                className="rounded-xl bg-cyan-600 px-3 py-3 text-sm font-black text-white"
              >
                Build bridge
              </button>
              <button
                type="button"
                onClick={() => setPendingBridge(null)}
                className="rounded-xl bg-zinc-800 px-3 py-3 text-sm font-bold text-zinc-200"
              >
                Cancel
              </button>
            </div>
          </section>
        )}
        {pendingConnection && activePlayer && (
          <section
            role="dialog"
            aria-modal="true"
            className="tinesty-above-navigation fixed inset-x-4 z-50 mx-auto max-h-[calc(72dvh-4.75rem)] max-w-xl overflow-y-auto rounded-2xl bg-amber-950 p-4 shadow-2xl ring-1 ring-amber-500/60"
          >
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-300">
              Choose the intended connection
            </p>
            <p className="mt-2 text-sm text-zinc-200">
              This cell touches more than one unfinished{" "}
              {constructionMode === "rail" ? "railway" : "road"}. Extend only
              one route, or intentionally join two eligible paths. Adjacency
              never silently merges them.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {pendingConnection.routeIds.map((routeId) => {
                const routeNumber =
                  setup.routes.findIndex(({ id }) => id === routeId) + 1;
                return (
                  <button
                    key={routeId}
                    type="button"
                    onClick={() =>
                      perform(() =>
                        constructionMode === "rail"
                          ? placeTransportRailCell(
                              setup,
                              activePlayer.id,
                              pendingConnection,
                              { routeId, allowanceSource },
                            )
                          : placeTransportRoadCell(
                              setup,
                              activePlayer.id,
                              pendingConnection,
                              { routeId, allowanceSource },
                            ),
                      )
                    }
                    className="rounded-xl bg-amber-500 px-3 py-3 text-sm font-black text-zinc-950"
                  >
                    Extend route {routeNumber}
                  </button>
                );
              })}
              {pendingConnection.mergeAllowed && (
                <button
                  type="button"
                  onClick={() =>
                    perform(() =>
                      constructionMode === "rail"
                        ? placeTransportRailCell(
                            setup,
                            activePlayer.id,
                            pendingConnection,
                            {
                              mergeRouteIds: pendingConnection.routeIds,
                              allowanceSource,
                            },
                          )
                        : placeTransportRoadCell(
                            setup,
                            activePlayer.id,
                            pendingConnection,
                            {
                              mergeRouteIds: pendingConnection.routeIds,
                              allowanceSource,
                            },
                          ),
                    )
                  }
                  className="col-span-2 rounded-xl bg-emerald-600 px-3 py-3 text-sm font-black text-white"
                >
                  Join routes into one completed route
                </button>
              )}
              <button
                type="button"
                onClick={() => setPendingConnection(null)}
                className="col-span-2 rounded-xl bg-zinc-800 px-3 py-3 text-sm font-bold text-zinc-200"
              >
                Cancel
              </button>
            </div>
          </section>
        )}
        {pendingFacility && activePlayer && (
          <section
            role="dialog"
            aria-modal="true"
            className="tinesty-above-navigation fixed inset-x-4 z-50 mx-auto max-h-[calc(72dvh-4.75rem)] max-w-xl overflow-y-auto rounded-2xl bg-fuchsia-950 p-4 shadow-2xl ring-1 ring-fuchsia-400/60"
          >
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-fuchsia-300">
              Build distribution center?
            </p>
            <p className="mt-2 text-sm leading-6 text-zinc-200">
              This uses your primary action and one of two lifetime allowances.
              Cost: ${(pendingFacility.cashCostCents / 100).toLocaleString()}
              {pendingFacility.woodCost
                ? ` plus ${pendingFacility.woodCost} each of wood, stone, and iron`
                : ""}
              . It adds 24 material storage and route revenue without route
              maintenance.
              {pendingFacility.sharedAccess
                ? " Because this is another player's directly connected route, it also grants half of its route revenue and its resources every other availability."
                : ""}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  perform(() =>
                    buildTransportDistributionCenter(
                      setup,
                      activePlayer.id,
                      pendingFacility.routeId,
                      pendingFacility.cell,
                    ),
                  )
                }
                className="rounded-xl bg-fuchsia-600 px-3 py-3 text-sm font-black text-white"
              >
                Build center
              </button>
              <button
                type="button"
                onClick={() => setPendingFacility(null)}
                className="rounded-xl bg-zinc-800 px-3 py-3 text-sm font-bold text-zinc-200"
              >
                Cancel
              </button>
            </div>
          </section>
        )}
        {pendingFacilityUpgrade && activePlayer && (
          <section
            role="dialog"
            aria-modal="true"
            className="tinesty-above-navigation fixed inset-x-4 z-50 mx-auto max-h-[calc(72dvh-4.75rem)] max-w-xl overflow-y-auto rounded-2xl bg-fuchsia-950 p-4 shadow-2xl ring-1 ring-fuchsia-400/60"
          >
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-fuchsia-300">
              Upgrade to {pendingFacilityUpgrade.toTier}?
            </p>
            <p className="mt-2 text-sm leading-6 text-zinc-200">
              Cost: $
              {(pendingFacilityUpgrade.cashCostCents / 100).toLocaleString()},{" "}
              {pendingFacilityUpgrade.woodCost} each of wood, stone, and iron,
              and {pendingFacilityUpgrade.developmentMoveCost} development
              moves. The upgraded facility increases its storage and revenue
              multiplier.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!pendingFacilityUpgrade.affordable}
                onClick={() =>
                  perform(() =>
                    upgradeTransportFacility(
                      setup,
                      activePlayer.id,
                      pendingFacilityUpgrade.facilityId,
                    ),
                  )
                }
                className="rounded-xl bg-fuchsia-600 px-3 py-3 text-sm font-black text-white disabled:bg-zinc-800 disabled:text-zinc-500"
              >
                Upgrade facility
              </button>
              <button
                type="button"
                onClick={() => setPendingFacilityUpgrade(null)}
                className="rounded-xl bg-zinc-800 px-3 py-3 text-sm font-bold text-zinc-200"
              >
                Cancel
              </button>
            </div>
            {pendingFacilityUpgrade.unavailableReason && (
              <p className="mt-2 text-xs text-rose-200">
                {pendingFacilityUpgrade.unavailableReason}
              </p>
            )}
          </section>
        )}
        {selectedRoute &&
          activePlayer &&
          routeActionView === "recover" &&
          selectedRouteRecoveryOptions.length > 0 && (
            <section
              aria-label="Recover selected route infrastructure"
              className="mt-3 rounded-2xl bg-rose-950/65 p-4 ring-1 ring-rose-500/60"
            >
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-rose-300">
                Recover infrastructure
              </p>
              <p className="mt-1 text-xs leading-5 text-zinc-400">
                Remove one cell, a complete bridge, or your complete competitor
                overpass. Physical tiles return immediately; eligible actual
                cash and materials return at 50%. The route beneath an overpass
                remains intact. This committed action cannot be undone.
              </p>
              <div className="mt-3 grid gap-2">
                {selectedRouteRecoveryOptions.map((option) => (
                  <button
                    key={option.cells.map(({ x, y }) => `${x},${y}`).join("|")}
                    type="button"
                    disabled={!option.available}
                    onClick={() => {
                      if (
                        window.confirm(
                          "Recover this infrastructure? The route may become unfinished or split, and this action cannot be undone.",
                        )
                      ) {
                        perform(() =>
                          dismantleTransportInfrastructure(
                            setup,
                            activePlayer.id,
                            option.routeId,
                            option.cells,
                          ),
                        );
                      }
                    }}
                    className="rounded-xl bg-rose-800 px-3 py-3 text-left text-xs font-bold text-white disabled:bg-zinc-800 disabled:text-zinc-500"
                  >
                    <span className="block">
                      Recover{" "}
                      {option.cells.length === 1
                        ? `cell ${option.cells[0]!.x + 1},${option.cells[0]!.y + 1}`
                        : `${option.cells.length}-cell bridge`}
                    </span>
                    <span className="mt-1 block font-normal opacity-80">
                      Return {option.routeTiles}{" "}
                      {option.routeTiles === 1 ? "tile" : "tiles"}
                      {option.cashCents
                        ? ` · $${(option.cashCents / 100).toLocaleString()}`
                        : ""}
                      {option.materials.wood
                        ? ` · ${option.materials.wood} wood`
                        : ""}
                      {option.materials.stone
                        ? ` · ${option.materials.stone} stone`
                        : ""}
                      {option.materials.iron
                        ? ` · ${option.materials.iron} iron`
                        : ""}{" "}
                      · {option.placementAllowances} construction{" "}
                      {option.placementAllowances === 1
                        ? "placement"
                        : "placements"}
                      {option.unavailableReason
                        ? ` · ${option.unavailableReason}`
                        : ""}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}
        {selectedRoute &&
          activePlayer &&
          routeActionView === "recover" &&
          selectedRouteRepositionOptions.length > 0 && (
            <section
              aria-label="Reposition selected unfinished route"
              className="mt-3 rounded-2xl bg-cyan-950/65 p-4 ring-1 ring-cyan-500/60"
            >
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-cyan-300">
                Reposition unfinished route tile
              </p>
              <p className="mt-1 text-xs leading-5 text-zinc-400">
                Move an open terminal tile atomically without changing your tile
                inventory. This uses two normal construction placements, pays
                the destination&apos;s full costs, and does not refund the
                source.
              </p>
              <div className="mt-3 grid gap-2">
                {selectedRouteRepositionOptions.map((option) => (
                  <button
                    key={`${option.source.x},${option.source.y}:${option.destination.x},${option.destination.y}:${option.destinationTownId ?? "open"}`}
                    type="button"
                    disabled={!option.affordable}
                    onClick={() => {
                      if (
                        window.confirm(
                          `Move cell ${option.source.x + 1},${option.source.y + 1} to ${option.destination.x + 1},${option.destination.y + 1}? This cannot be undone.`,
                        )
                      ) {
                        perform(() =>
                          repositionTransportInfrastructure(
                            setup,
                            activePlayer.id,
                            option.routeId,
                            option.source,
                            option.destination,
                            option.destinationTownId,
                          ),
                        );
                      }
                    }}
                    className="rounded-xl bg-cyan-700 px-3 py-3 text-left text-xs font-bold text-white disabled:bg-zinc-800 disabled:text-zinc-500"
                  >
                    <span className="block">
                      {option.source.x + 1},{option.source.y + 1} →{" "}
                      {option.destination.x + 1},{option.destination.y + 1}
                      {option.destinationTownId
                        ? ` · connect ${setup.map.towns.find(({ id }) => id === option.destinationTownId)?.name}`
                        : ""}
                    </span>
                    <span className="mt-1 block font-normal opacity-80">
                      2 placements · $$
                      {(
                        (option.placementFeeCents + option.modeCashCostCents) /
                        100
                      ).toLocaleString()}
                      {option.woodCost ? ` · ${option.woodCost} wood` : ""}
                      {option.stoneCost ? ` · ${option.stoneCost} stone` : ""}
                      {option.ironCost ? ` · ${option.ironCost} iron` : ""}
                      {option.unavailableReason
                        ? ` · ${option.unavailableReason}`
                        : ""}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}
        {selectedRoute &&
          activePlayer &&
          routeActionView === "recover" &&
          selectedBridgeRepositionOptions.length > 0 && (
            <section
              aria-label="Reposition selected unfinished bridge"
              className="mt-3 rounded-2xl bg-cyan-950/65 p-4 ring-1 ring-cyan-500/60"
            >
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-cyan-300">
                Reposition unfinished bridge
              </p>
              <p className="mt-1 text-xs leading-5 text-zinc-400">
                Move one whole declared bridge span to another same-size legal
                span. The move uses two normal placements, preserves physical
                tile identity, pays all new bridge costs, and refunds nothing
                from the old span.
              </p>
              <div className="mt-3 grid gap-2">
                {selectedBridgeRepositionOptions.map((option) => (
                  <button
                    key={`${option.sourceSpanId}:${option.destinationSpanId}`}
                    type="button"
                    disabled={!option.affordable}
                    onClick={() => {
                      if (
                        window.confirm(
                          `Move bridge ${option.sourceSpanId} to ${option.destinationSpanId}? This cannot be undone.`,
                        )
                      ) {
                        perform(() =>
                          repositionTransportBridge(
                            setup,
                            activePlayer.id,
                            option.routeId,
                            option.sourceSpanId,
                            option.destinationSpanId,
                          ),
                        );
                      }
                    }}
                    className="rounded-xl bg-cyan-700 px-3 py-3 text-left text-xs font-bold text-white disabled:bg-zinc-800 disabled:text-zinc-500"
                  >
                    <span className="block">
                      {option.sourceSpanId} → {option.destinationSpanId}
                    </span>
                    <span className="mt-1 block font-normal opacity-80">
                      2 placements · $$
                      {(
                        (option.placementFeeCents +
                          option.bridgeCashCostCents) /
                        100
                      ).toLocaleString()}
                      {option.stoneCost ? ` · ${option.stoneCost} stone` : ""}
                      {option.ironCost ? ` · ${option.ironCost} iron` : ""}
                      {option.unavailableReason
                        ? ` · ${option.unavailableReason}`
                        : ""}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}
        <CollapsiblePanel title="Turn help and costs" className="mt-3">
          {setup.status === "selecting-villages" ? (
            <section className="mt-4 rounded-2xl bg-cyan-950/60 p-4 ring-1 ring-cyan-700/50">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-cyan-300">
                Starting village {setup.selectionIndex + 1} of{" "}
                {setup.players.length}
              </p>
              <p className="mt-2 text-lg font-black text-white">
                {selectingPlayer?.name}, choose any unclaimed town
              </p>
              <p className="mt-1 text-sm text-zinc-400">
                The first gameplay order will be the reverse of this selection
                order.
              </p>
            </section>
          ) : (
            activePlayer && (
              <section className="mt-4 rounded-2xl bg-cyan-950/60 p-4 ring-1 ring-cyan-700/50">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-cyan-300">
                      Round {setup.roundNumber} · Turn {setup.turnNumber}
                    </p>
                    <p className="mt-1 text-xl font-black text-white">
                      {activePlayer.name}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-black text-emerald-300">
                      ${(activePlayer.cashCents / 100).toLocaleString()}
                    </p>
                    <p className="mt-2 flex items-center justify-end gap-2 text-xs text-zinc-400">
                      <span
                        className="tinesty-raised-tile grid size-7 place-items-center rounded-md border border-cyan-300 bg-cyan-700 font-black text-white"
                        aria-hidden="true"
                      >
                        {activePlayer.routeTiles}
                      </span>
                      <span>route tiles</span>
                    </p>
                  </div>
                </div>
                <div
                  className="mt-3 grid grid-cols-2 gap-2"
                  role="group"
                  aria-label="Construction mode"
                >
                  <button
                    type="button"
                    aria-pressed={constructionMode === "road"}
                    onClick={() => {
                      setConstructionMode("road");
                      setPendingConnection(null);
                      setPendingShipping(null);
                      setPendingBridge(null);
                      setPendingFacility(null);
                    }}
                    className={`rounded-xl px-2 py-2 text-sm font-black ${constructionMode === "road" ? "bg-amber-400 text-zinc-950" : "bg-zinc-900 text-zinc-400"}`}
                  >
                    Road
                  </button>
                  <button
                    type="button"
                    aria-pressed={constructionMode === "rail"}
                    onClick={() => {
                      setConstructionMode("rail");
                      setPendingConnection(null);
                      setPendingShipping(null);
                      setPendingBridge(null);
                      setPendingCrossing(null);
                      setPendingFacility(null);
                    }}
                    className={`rounded-xl px-2 py-2 text-sm font-black ${constructionMode === "rail" ? "bg-sky-500 text-zinc-950" : "bg-zinc-900 text-zinc-400"}`}
                  >
                    Rail
                  </button>
                  <button
                    type="button"
                    aria-pressed={constructionMode === "shipping"}
                    onClick={() => {
                      setConstructionMode("shipping");
                      setPendingConnection(null);
                      setPendingBridge(null);
                      setPendingCrossing(null);
                      setPendingFacility(null);
                    }}
                    className={`rounded-xl px-2 py-2 text-sm font-black ${constructionMode === "shipping" ? "bg-violet-500 text-white" : "bg-zinc-900 text-zinc-400"}`}
                  >
                    Shipping
                  </button>
                  <button
                    type="button"
                    aria-pressed={constructionMode === "facility"}
                    onClick={() => {
                      setConstructionMode("facility");
                      setPendingConnection(null);
                      setPendingBridge(null);
                      setPendingCrossing(null);
                      setPendingShipping(null);
                    }}
                    className={`rounded-xl px-2 py-2 text-sm font-black ${constructionMode === "facility" ? "bg-fuchsia-600 text-white" : "bg-zinc-900 text-zinc-400"}`}
                  >
                    Distribution center
                  </button>
                </div>
                {setup.activeConstructionCard &&
                  constructionMode !== "facility" && (
                    <div
                      className="mt-3 grid grid-cols-2 gap-2"
                      role="group"
                      aria-label="Construction allowance"
                    >
                      <button
                        type="button"
                        aria-pressed={allowanceSource === "normal"}
                        onClick={() => {
                          setConstructionAllowanceSource("normal");
                          setPendingConnection(null);
                          setPendingShipping(null);
                          setPendingBridge(null);
                          setPendingCrossing(null);
                        }}
                        className={`rounded-xl px-2 py-2 text-xs font-black ${allowanceSource === "normal" ? "bg-amber-400 text-zinc-950" : "bg-zinc-900 text-zinc-400"}`}
                      >
                        Normal · {setup.turnAllowances.constructionPlacements}/6
                      </button>
                      <button
                        type="button"
                        aria-pressed={allowanceSource === "card"}
                        onClick={() => {
                          setConstructionAllowanceSource("card");
                          setPendingConnection(null);
                          setPendingShipping(null);
                          setPendingBridge(null);
                          setPendingCrossing(null);
                        }}
                        className={`rounded-xl px-2 py-2 text-xs font-black ${allowanceSource === "card" ? "bg-cyan-500 text-zinc-950" : "bg-zinc-900 text-zinc-400"}`}
                      >
                        Card · {setup.activeConstructionCard.placementsUsed}/
                        {setup.activeConstructionCard.placementLimit}
                      </button>
                    </div>
                  )}
                <p className="mt-3 text-sm text-zinc-300">
                  {constructionMode === "road"
                    ? "Tap an amber cell to place a road. Cyan water highlights show an affordable declared bridge."
                    : constructionMode === "rail"
                      ? "Tap an amber cell to build rail directly for $500. Resource presets also use two stone and two iron; direct rail bridges add those costs to normal bridge requirements."
                      : constructionMode === "shipping"
                        ? "Tap a violet water cell to place shipping between accessible port towns. Each tile costs $500; resource presets also use two wood and two iron."
                        : "Tap a highlighted operational town-to-town land-route cell to choose a distribution center. DC-to-town branches cannot support another center. You may use your own route or a competitor route connected directly through one of your operational routes."}{" "}
                  {constructionMode !== "facility" && (
                    <>
                      Placements{" "}
                      {setup.turnAllowances.constructionPlacements + 1}
                      –3 are free; placements 4–6 add $500 each.
                    </>
                  )}
                </p>
                {constructionMode === "rail" &&
                  allRailConstructionOptions.length > 0 &&
                  !railConstructionAffordable && (
                    <p className="mt-3 rounded-xl bg-zinc-950/70 p-3 text-xs text-zinc-400">
                      Direct rail is available after you have $500
                      {TRANSPORT_PRESET_FEATURES[setup.config.preset].resources
                        ? ", two stone, and two iron"
                        : ""}{" "}
                      plus any additional placement fee.
                    </p>
                  )}
                {blockedBridge && (
                  <p className="mt-3 rounded-xl bg-zinc-950/70 p-3 text-xs text-zinc-400">
                    Declared bridge nearby: {blockedBridge.unavailableReason}.
                    The bridge remains unchanged until every requirement is
                    available.
                  </p>
                )}
                {blockedCrossing && (
                  <p className="mt-3 rounded-xl bg-zinc-950/70 p-3 text-xs text-zinc-400">
                    Competitor crossing available:{" "}
                    {blockedCrossing.unavailableReason}. Both networks remain
                    independent until every requirement is available.
                  </p>
                )}
                {constructionMode === "shipping" && blockedShipping && (
                  <p className="mt-3 rounded-xl bg-zinc-950/70 p-3 text-xs text-zinc-400">
                    Shipping route available:{" "}
                    {blockedShipping.unavailableReason}.
                  </p>
                )}
                {constructionMode === "facility" && blockedFacility && (
                  <p className="mt-3 rounded-xl bg-zinc-950/70 p-3 text-xs text-zinc-400">
                    Distribution center available:{" "}
                    {blockedFacility.unavailableReason}.
                  </p>
                )}
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      perform(() =>
                        buyTransportRouteTiles(setup, activePlayer.id, 1),
                      )
                    }
                    className="rounded-xl bg-zinc-800 px-2 py-3 text-xs font-bold text-white"
                  >
                    Buy tile
                    <br />
                    <span className="text-zinc-400">$500</span>
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(setup.endgame)}
                    onClick={() =>
                      perform(() =>
                        sellTransportRouteTiles(setup, activePlayer.id, 1),
                      )
                    }
                    className="rounded-xl bg-zinc-800 px-2 py-3 text-xs font-bold text-white disabled:opacity-35"
                  >
                    Sell tile
                    <br />
                    <span className="text-zinc-400">$250</span>
                  </button>
                  <button
                    type="button"
                    disabled={
                      !canUndoLastTransportConstruction(setup, activePlayer.id)
                    }
                    onClick={() =>
                      perform(() =>
                        undoLastTransportConstruction(setup, activePlayer.id),
                      )
                    }
                    className="rounded-xl bg-amber-800 px-2 py-3 text-xs font-bold text-white disabled:opacity-35"
                  >
                    Undo last action
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowTurnReview(true)}
                    className="rounded-xl bg-emerald-700 px-2 py-3 text-xs font-black text-white"
                  >
                    Review turn
                  </button>
                </div>
                {!setup.endgame &&
                  setup.tileBankCount === 0 &&
                  !transportAllTownsConnected(setup) && (
                    <button
                      type="button"
                      onClick={() =>
                        perform(() =>
                          initiateTransportEndgameCountdown(
                            setup,
                            activePlayer.id,
                          ),
                        )
                      }
                      className="mt-2 w-full rounded-xl bg-amber-600 px-3 py-3 text-sm font-black text-zinc-950"
                    >
                      Start ten-round endgame countdown
                    </button>
                  )}
              </section>
            )
          )}
        </CollapsiblePanel>
        {showTurnReview && setup.status === "playing" && activePlayer && (
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="transport-turn-review-title"
            className="tinesty-above-navigation fixed inset-x-4 z-50 mx-auto max-h-[calc(78dvh-4.75rem)] max-w-xl overflow-y-auto rounded-2xl bg-emerald-950 p-4 shadow-2xl ring-1 ring-emerald-400/70"
          >
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-300">
              Turn confirmation
            </p>
            <h2
              id="transport-turn-review-title"
              className="mt-2 text-xl font-black text-white"
            >
              Review {activePlayer.name}&apos;s turn
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-zinc-200">
              {currentTurnEvents.length > 0 ? (
                currentTurnEvents.map((event, index) => (
                  <li
                    key={`${event.type}-${index}`}
                    className="rounded-lg bg-zinc-950/65 p-2"
                  >
                    {describeTransportEvent(event, setup)}
                  </li>
                ))
              ) : (
                <li className="rounded-lg bg-zinc-950/65 p-2 text-zinc-400">
                  No actions taken. Passing is allowed.
                </li>
              )}
            </ul>
            <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg bg-zinc-950/65 p-2">
                <dt className="text-zinc-500">Unused construction</dt>
                <dd className="mt-1 font-black text-white">
                  {Math.max(
                    0,
                    TRANSPORT_RULES.maximumConstructionPlacements -
                      setup.turnAllowances.constructionPlacements,
                  )}
                </dd>
              </div>
              <div className="rounded-lg bg-zinc-950/65 p-2">
                <dt className="text-zinc-500">Unused development</dt>
                <dd className="mt-1 font-black text-white">
                  {Math.max(0, 6 - setup.turnAllowances.developmentMoves)}
                </dd>
              </div>
              <div className="col-span-2 rounded-lg bg-zinc-950/65 p-2">
                <dt className="text-zinc-500">
                  Projected next-turn net income
                </dt>
                <dd
                  className={`mt-1 font-black ${projectedIncomeNetCents < 0 ? "text-rose-300" : "text-emerald-300"}`}
                >
                  {projectedIncomeNetCents < 0 ? "−" : "+"}$
                  {(Math.abs(projectedIncomeNetCents) / 100).toLocaleString()}
                </dd>
              </div>
            </dl>
            <p className="mt-3 text-xs leading-5 text-zinc-400">
              Confirming commits the turn. Return to the board if you want to
              edit any reversible draft action.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setShowTurnReview(false)}
                className="rounded-xl bg-zinc-800 px-3 py-3 text-sm font-bold text-white"
              >
                Return to board
              </button>
              <button
                type="button"
                onClick={() =>
                  perform(() => endTransportTurn(setup, activePlayer.id))
                }
                className="rounded-xl bg-emerald-500 px-3 py-3 text-sm font-black text-zinc-950"
              >
                Confirm turn
              </button>
            </div>
          </section>
        )}
        {setup.status === "playing" && activePlayer && (
          <CollapsiblePanel
            title="More actions"
            className="mt-3"
            contentClassName="space-y-3 p-3"
          >
            {setup.status === "playing" &&
              activePlayer &&
              TRANSPORT_PRESET_FEATURES[setup.config.preset].resources && (
                <CollapsiblePanel
                  title={`Materials (${activePlayer.materials.wood + activePlayer.materials.stone + activePlayer.materials.iron}/${activePlayer.materialStorage})`}
                  className="mt-3"
                >
                  <p className="mb-3 text-xs leading-5 text-zinc-400">
                    Buy for $250 each, up to 24 total purchases per turn. Sell
                    voluntarily for $125 each. Material trading closes the
                    current construction undo boundary.
                  </p>
                  <div className="space-y-2">
                    {(["wood", "stone", "iron"] as const).map((material) => (
                      <div
                        key={material}
                        className="grid grid-cols-[1fr_auto_auto] items-center gap-2 rounded-xl bg-zinc-950/70 p-2"
                      >
                        <span className="text-sm font-bold capitalize text-zinc-200">
                          {material} · {activePlayer.materials[material]}
                        </span>
                        <button
                          type="button"
                          aria-label={`Buy one ${material}`}
                          onClick={() =>
                            perform(() =>
                              buyTransportMaterials(
                                setup,
                                activePlayer.id,
                                material,
                                1,
                              ),
                            )
                          }
                          className="rounded-lg bg-cyan-800 px-3 py-2 text-xs font-bold text-white"
                        >
                          Buy
                        </button>
                        <button
                          type="button"
                          aria-label={`Sell one ${material}`}
                          disabled={activePlayer.materials[material] < 1}
                          onClick={() =>
                            perform(() =>
                              sellTransportMaterials(
                                setup,
                                activePlayer.id,
                                material,
                                1,
                              ),
                            )
                          }
                          className="rounded-lg bg-zinc-800 px-3 py-2 text-xs font-bold text-zinc-200 disabled:opacity-35"
                        >
                          Sell
                        </button>
                      </div>
                    ))}
                  </div>
                  <p className="mt-3 text-xs text-zinc-500">
                    Purchased this turn: {setup.turnAllowances.materialsBought}
                    /24
                  </p>
                </CollapsiblePanel>
              )}
            {setup.status === "playing" &&
              activePlayer &&
              TRANSPORT_PRESET_FEATURES[setup.config.preset].trading && (
                <TransportTradePanel
                  setup={setup}
                  player={activePlayer}
                  perform={perform}
                />
              )}
            {setup.status === "playing" &&
              activePlayer &&
              TRANSPORT_PRESET_FEATURES[setup.config.preset].actionCards && (
                <CollapsiblePanel
                  title={`Private action cards (${activePlayer.actionCards.length}/3)`}
                  className="mt-3"
                >
                  <p className="mb-3 text-xs leading-5 text-zinc-400">
                    Drawing uses the primary action and is irreversible. A card
                    cannot be played until the beginning of your next turn.
                    Immediate, construction, economic, lawyer, and takeover
                    effects are enabled through their matching action panels.
                  </p>
                  <div className="space-y-2">
                    {activePlayer.actionCards.map((held) => {
                      const card = getTransportActionCard(held.cardId)!;
                      const eligible =
                        held.drawnTurn < setup.turnNumber &&
                        !setup.turnAllowances.regularActionCardPlayed;
                      const conversionRoutes =
                        card.id === "railway-conversion"
                          ? setup.routes.filter(
                              (route) =>
                                route.ownerId === activePlayer.id &&
                                route.status === "operational" &&
                                route.mode !== "shipping" &&
                                route.cells.some(
                                  (cell) =>
                                    !setup.cellModes.some(
                                      (record) =>
                                        record.routeId === route.id &&
                                        record.mode === "rail" &&
                                        record.cell.x === cell.x &&
                                        record.cell.y === cell.y,
                                    ),
                                ),
                            )
                          : [];
                      const securityLimit =
                        card.id === "route-security-6"
                          ? 6
                          : card.id === "route-security-9"
                            ? 9
                            : 0;
                      const securityRoutes = securityLimit
                        ? setup.routes.filter((route) => {
                            const remaining = route.cells.filter(
                              (cell) =>
                                !setup.protectedCells.some(
                                  (record) =>
                                    record.routeId === route.id &&
                                    record.cell.x === cell.x &&
                                    record.cell.y === cell.y,
                                ),
                            ).length;
                            return (
                              route.ownerId === activePlayer.id &&
                              route.status === "operational" &&
                              remaining > 0 &&
                              remaining <= securityLimit
                            );
                          })
                        : [];
                      return (
                        <div
                          key={held.cardId}
                          className="rounded-xl bg-violet-950/60 p-3 ring-1 ring-violet-700/50"
                        >
                          <p className="text-sm font-black text-violet-100">
                            {card.name}
                          </p>
                          <p className="mt-1 text-xs text-violet-300">
                            {card.variant} · drawn turn {held.drawnTurn}
                            {held.drawnTurn < setup.turnNumber
                              ? " · eligible"
                              : " · available next turn"}
                          </p>
                          {(conversionRoutes.length > 0 ||
                            securityRoutes.length > 0) && (
                            <div className="mt-2 grid gap-2">
                              {conversionRoutes.map((route) => (
                                <button
                                  key={route.id}
                                  type="button"
                                  disabled={!eligible}
                                  onClick={() =>
                                    perform(() =>
                                      playTransportRailwayConversionCard(
                                        setup,
                                        activePlayer.id,
                                        held.cardId,
                                        route.id,
                                      ),
                                    )
                                  }
                                  className="rounded-lg bg-sky-700 px-3 py-2 text-left text-xs font-black text-white disabled:bg-zinc-800 disabled:text-zinc-500"
                                >
                                  Convert route{" "}
                                  {setup.routes.findIndex(
                                    ({ id }) => id === route.id,
                                  ) + 1}{" "}
                                  to railway
                                </button>
                              ))}
                              {securityRoutes.map((route) => (
                                <button
                                  key={route.id}
                                  type="button"
                                  disabled={!eligible}
                                  onClick={() =>
                                    perform(() =>
                                      playTransportRouteSecurityCard(
                                        setup,
                                        activePlayer.id,
                                        held.cardId,
                                        route.id,
                                      ),
                                    )
                                  }
                                  className="rounded-lg bg-emerald-700 px-3 py-2 text-left text-xs font-black text-white disabled:bg-zinc-800 disabled:text-zinc-500"
                                >
                                  Protect route{" "}
                                  {setup.routes.findIndex(
                                    ({ id }) => id === route.id,
                                  ) + 1}
                                </button>
                              ))}
                            </div>
                          )}
                          {conversionRoutes.length === 0 &&
                            securityRoutes.length === 0 &&
                            !card.id.startsWith("production-boom-") &&
                            !card.id.startsWith("construction-subsidy-") &&
                            card.id !== "rapid-construction-6" &&
                            card.id !== "major-construction-9" &&
                            held.drawnTurn < setup.turnNumber && (
                              <p className="mt-2 text-xs text-zinc-500">
                                {card.id === "railway-conversion" ||
                                securityLimit
                                  ? "No eligible route right now."
                                  : "Use the matching action panel below, or this effect is not enabled yet."}
                              </p>
                            )}
                        </div>
                      );
                    })}
                    {activePlayer.actionCards.length === 0 && (
                      <p className="rounded-xl bg-zinc-950/70 p-3 text-sm text-zinc-500">
                        No cards held.
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={
                      setup.turnAllowances.primaryActionUsed ||
                      activePlayer.actionCards.length >= 3 ||
                      setup.actionCardDrawCount >= setup.actionCardOrder.length
                    }
                    onClick={() =>
                      perform(() =>
                        drawTransportActionCard(setup, activePlayer.id),
                      )
                    }
                    className="mt-3 w-full rounded-xl bg-violet-700 px-3 py-3 text-sm font-black text-white disabled:bg-zinc-800 disabled:text-zinc-500"
                  >
                    Draw action card ·{" "}
                    {setup.actionCardOrder.length - setup.actionCardDrawCount}{" "}
                    remaining
                  </button>
                </CollapsiblePanel>
              )}
            {setup.status === "playing" && activePlayer && (
              <TransportLawyerCardPanel
                setup={setup}
                player={activePlayer}
                perform={perform}
              />
            )}
            {setup.status === "playing" && activePlayer && (
              <TransportProductionBoomPanel
                setup={setup}
                player={activePlayer}
                perform={perform}
              />
            )}
            {setup.status === "playing" && activePlayer && (
              <TransportConstructionSubsidyPanel
                setup={setup}
                player={activePlayer}
                perform={perform}
              />
            )}
            {setup.status === "playing" && activePlayer && (
              <TransportConstructionCardPanel
                setup={setup}
                player={activePlayer}
                perform={perform}
                onActivate={() => setConstructionAllowanceSource("card")}
              />
            )}
            {setup.status === "playing" &&
              activePlayer &&
              facilityDecommissionOptions.length > 0 && (
                <CollapsiblePanel
                  title="Distribution-center removal"
                  className="mt-3"
                >
                  <p className="mb-3 text-xs leading-5 text-zinc-400">
                    An unshared center is recovered immediately. A center with
                    operational shared connections begins an irrevocable
                    three-round public notice; benefits continue until automatic
                    removal.
                  </p>
                  <div className="space-y-2">
                    {facilityDecommissionOptions.map((option) => {
                      const facility = setup.distributionCenters.find(
                        ({ id }) => id === option.facilityId,
                      )!;
                      return (
                        <div
                          key={option.facilityId}
                          className="rounded-xl bg-zinc-950/70 p-3"
                        >
                          <p className="text-sm font-bold text-zinc-200">
                            {facility.tier} center · cell {facility.cell.x + 1},
                            {facility.cell.y + 1}
                          </p>
                          {facility.decommissioning ? (
                            <p className="mt-1 text-xs text-amber-300">
                              Irrevocable notice active · removal round{" "}
                              {facility.decommissioning.removalRound}
                            </p>
                          ) : (
                            <button
                              type="button"
                              disabled={!option.available}
                              onClick={() => {
                                const description = option.immediate
                                  ? "Recover this distribution center immediately?"
                                  : `Begin an irrevocable removal notice through round ${option.removalRound}?`;
                                if (window.confirm(description))
                                  perform(() =>
                                    decommissionTransportFacility(
                                      setup,
                                      activePlayer.id,
                                      option.facilityId,
                                    ),
                                  );
                              }}
                              className="mt-2 w-full rounded-lg bg-rose-800 px-3 py-2 text-xs font-black text-white disabled:bg-zinc-800 disabled:text-zinc-500"
                            >
                              {option.immediate
                                ? "Recover center now"
                                : `Schedule removal · round ${option.removalRound}`}
                            </button>
                          )}
                          <p className="mt-1 text-xs text-zinc-500">
                            50% recovery: $
                            {(option.recoveredCashCents / 100).toLocaleString()}
                            {option.recoveredMaterials.wood +
                              option.recoveredMaterials.stone +
                              option.recoveredMaterials.iron >
                            0
                              ? ` · ${option.recoveredMaterials.wood} wood · ${option.recoveredMaterials.stone} stone · ${option.recoveredMaterials.iron} iron`
                              : ""}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </CollapsiblePanel>
              )}
          </CollapsiblePanel>
        )}
        {(setup.productionBooms.length > 0 ||
          setup.constructionSubsidies.length > 0 ||
          setup.legalProtections.length > 0 ||
          setup.ceaseAndDesists.length > 0 ||
          setup.productionRestrictions.length > 0) && (
          <CollapsiblePanel title="Active effects" className="mt-3">
            <ul className="space-y-1 text-sm text-amber-100">
              {setup.productionBooms.map((boom) => (
                <li key={boom.cardId}>
                  {setup.players.find(({ id }) => id === boom.playerId)?.name ??
                    "A player"}{" "}
                  · Production Boom · {boom.collectionsRemaining}{" "}
                  {boom.collectionsRemaining === 1
                    ? "collection"
                    : "collections"}{" "}
                  remaining
                </li>
              ))}
              {setup.constructionSubsidies.map((subsidy) => (
                <li key={subsidy.cardId}>
                  {setup.players.find(({ id }) => id === subsidy.playerId)
                    ?.name ?? "A player"}{" "}
                  · Construction Subsidy · {subsidy.turnsRemaining}{" "}
                  {subsidy.turnsRemaining === 1 ? "turn" : "turns"} remaining
                </li>
              ))}
              {setup.legalProtections.map((effect) => (
                <li key={`protection-${effect.playerId}`}>
                  {setup.players.find(({ id }) => id === effect.playerId)?.name}{" "}
                  · Legal Protection · {effect.roundsRemaining}{" "}
                  {effect.roundsRemaining === 1 ? "round" : "rounds"} remaining
                </li>
              ))}
              {setup.ceaseAndDesists.map((effect) => (
                <li key={`cease-${effect.playerId}`}>
                  {setup.players.find(({ id }) => id === effect.playerId)?.name}{" "}
                  · Cease and Desist · {effect.turnsRemaining}{" "}
                  {effect.turnsRemaining === 1 ? "turn" : "turns"} remaining
                </li>
              ))}
              {setup.productionRestrictions.map((effect, index) => (
                <li key={`restriction-${effect.playerId}-${index}`}>
                  {setup.players.find(({ id }) => id === effect.playerId)?.name}{" "}
                  · Production Restriction · {effect.collectionsRemaining}{" "}
                  {effect.collectionsRemaining === 1
                    ? "collection"
                    : "collections"}{" "}
                  remaining
                </li>
              ))}
            </ul>
          </CollapsiblePanel>
        )}
        {actionError && (
          <p
            role="alert"
            className="mt-3 rounded-xl bg-rose-950/75 p-3 text-sm text-rose-200 ring-1 ring-rose-800"
          >
            {actionError}
          </p>
        )}
        <CollapsiblePanel title="Players and standings" className="mt-3">
          <div className="grid grid-cols-2 gap-2">
            {setup.players.map((player, index) => {
              const ownership = transportOwnershipPattern(index);
              const score = standings.scores.find(
                ({ playerId }) => playerId === player.id,
              )!;
              return (
                <div
                  key={player.id}
                  className={`rounded-xl p-3 text-sm ${activePlayer?.id === player.id ? "bg-violet-950 ring-1 ring-violet-500" : "bg-zinc-900"}`}
                >
                  <span
                    aria-label={`${ownership.name} ownership pattern`}
                    style={ownership.style}
                    className={`mr-2 inline-block size-3 rounded-full align-middle ring-1 ring-white/70 ${PLAYER_COLORS[index]}`}
                  />
                  <span className="flex items-center gap-2">
                    <TinestyPlayerAvatar
                      playerName={player.name}
                      opponentId={player.aiOpponentId}
                      avatarId={player.avatarId}
                      avatarBackground={player.avatarBackground}
                      className="size-10"
                    />
                    <b className="text-white">{player.name}</b>
                  </span>
                  <span className="mt-1 block text-xs font-bold text-amber-200">
                    {setup.config.victory === "network"
                      ? `${score.networkTowns} connected towns`
                      : `$${(score.grossWealthCents / 100).toLocaleString()} gross wealth`}
                  </span>
                  <span className="mt-1 block text-xs text-zinc-500">
                    ${(player.cashCents / 100).toLocaleString()} cash ·{" "}
                    {player.routeTiles} tiles ·{" "}
                    {
                      setup.routes.filter(
                        ({ ownerId, status }) =>
                          ownerId === player.id && status === "operational",
                      ).length
                    }{" "}
                    routes ·{" "}
                    {
                      setup.distributionCenters.filter(
                        ({ ownerId }) => ownerId === player.id,
                      ).length
                    }{" "}
                    centers · {player.distributionCentersRemaining} remaining ·{" "}
                    {ownership.name}
                  </span>
                </div>
              );
            })}
          </div>
        </CollapsiblePanel>
        <CollapsiblePanel title="Game details" className="mt-4">
          <dl className="space-y-2 text-sm text-zinc-300">
            <div className="flex justify-between">
              <dt>Tile bank</dt>
              <dd>{setup.tileBankCount}</dd>
            </div>
            <div className="flex justify-between">
              <dt>Construction</dt>
              <dd>{setup.turnAllowances.constructionPlacements}/6</dd>
            </div>
            <div className="flex justify-between">
              <dt>Development</dt>
              <dd>{setup.turnAllowances.developmentMoves}/6</dd>
            </div>
            <div className="flex justify-between">
              <dt>Distribution centers</dt>
              <dd>{setup.distributionCenters.length}</dd>
            </div>
            <div className="flex justify-between">
              <dt>Town milestones awarded</dt>
              <dd>{setup.townMilestoneAwards.length}</dd>
            </div>
            <div className="flex justify-between">
              <dt>Map status</dt>
              <dd>Approved Phase 1</dd>
            </div>
          </dl>
          <div className="mt-4 border-t border-zinc-800 pt-4">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-zinc-500">
              Routes ({setup.routes.length})
            </p>
            {setup.routes.length === 0 ? (
              <p className="mt-2 text-sm text-zinc-500">
                No routes have been started.
              </p>
            ) : (
              <ol className="mt-2 space-y-2">
                {setup.routes.map((route) => (
                  <li
                    key={route.id}
                    className="rounded-xl bg-zinc-950/70 p-3 text-sm leading-5 text-zinc-300"
                  >
                    {describeTransportRoute(route, setup)}
                  </li>
                ))}
              </ol>
            )}
          </div>
          {setup.distributionCenters.length > 0 && (
            <div className="mt-4 border-t border-zinc-800 pt-4">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-zinc-500">
                Distribution centers
              </p>
              <ol className="mt-2 space-y-2">
                {setup.distributionCenters.map((facility) => {
                  const owner = setup.players.find(
                    ({ id }) => id === facility.ownerId,
                  );
                  const route = setup.routes.find(
                    ({ id }) => id === facility.supportingRouteId,
                  );
                  const upgrade = facilityUpgradeOptions.find(
                    ({ facilityId }) => facilityId === facility.id,
                  );
                  return (
                    <li
                      key={facility.id}
                      className="rounded-xl bg-fuchsia-950/35 p-3 text-sm leading-5 text-zinc-300"
                    >
                      <b className="text-fuchsia-200">{owner?.name}</b> ·{" "}
                      {facility.tier} · route{" "}
                      {setup.routes.findIndex(({ id }) => id === route?.id) + 1}{" "}
                      · cell {facility.cell.x + 1},{facility.cell.y + 1}
                      {route?.ownerId !== facility.ownerId
                        ? ` · shared-resource counter ${facility.sharedResourceTurnCount}`
                        : ""}
                      {upgrade && (
                        <button
                          type="button"
                          onClick={() => setPendingFacilityUpgrade(upgrade)}
                          className="mt-2 block w-full rounded-lg bg-fuchsia-700 px-3 py-2 text-xs font-black text-white"
                        >
                          Review {upgrade.toTier} upgrade
                        </button>
                      )}
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
        </CollapsiblePanel>
        <CollapsiblePanel title="Rules and how to play" className="mt-3">
          <button
            type="button"
            onClick={() => setTutorialStepIndex(0)}
            className="mb-3 w-full rounded-xl bg-cyan-700 px-4 py-3 text-sm font-black text-white"
          >
            Replay {setup.config.preset} tutorial
          </button>
          <div className="space-y-2 text-sm leading-6 text-zinc-300">
            <p>
              Your first road must begin beside your starting village. Later
              roads may begin at towns or distribution centers in your
              operational network.
            </p>
            <p>
              Road and shipping tiles connect only across shared edges. Ordinary
              route cells may have at most two connections, so branching happens
              only at towns or distribution centers; shipping begins, ends, and
              changes to land travel only at ports.
            </p>
            <p>
              Construction is the primary action: place up to three route tiles
              free, then up to three more for $500 each. Every shipping tile
              also costs $500; Merchant and Dynasty spend two wood and two iron.
              Buying and selling tiles use separate turn limits.
            </p>
            <p>
              Each player may build two basic distribution centers in their
              lifetime. A center costs $2,000 and, in resource presets, four
              each of wood, stone, and iron. It consumes the primary action,
              occupies one completed land route, adds 24 storage, and earns
              another full copy of that route&apos;s revenue without
              maintenance. A directly connected competitor route also grants
              half its revenue and its terrain resources every other
              availability; facility ownership remains independent from route
              ownership.
            </p>
            <p>
              A center owner may start road or rail branches from open sides of
              the center. Branches have their own identity, maintenance,
              production, and route income. Their value uses the destination
              town plus the average value of the supporting route&apos;s
              original towns.
            </p>
            <p>
              Dynasty players may upgrade roads, railways, and shipping through
              three levels. Each occupied cell costs $500, one development move,
              and the shown mode-specific materials per level. Bridges develop
              atomically, rail conversion preserves level, and route economics
              use the lowest complete-route level.
            </p>
            <p>
              Dynasty players may upgrade a basic center to a terminal, then a
              hub. Terminals provide 48 storage and double the
              facility-supported route revenue; hubs provide 72 storage and
              triple it. Upgrade costs and required development moves are shown
              before confirmation.
            </p>
            <p>
              Merchant and Dynasty players may protect completed route cells for
              $500 and one development move per cell. Bridge spans are protected
              atomically. A route must be fully protected before it receives
              whole-route takeover immunity.
            </p>
            <p>
              Completing a route awards only the highest new connection
              milestone at its destination. The permanent ledger prevents the
              same milestone from being awarded twice. Cash is always paid;
              bonus route tiles come only from the finite bank.
            </p>
            <p>
              At turn availability, completed owned roads earn 10% of their
              endpoint town values and pay $25 maintenance per physical tile.
              Minor shipping earns 1.5× route revenue, doubles resource
              production, and costs $50 maintenance per tile. Merchant and
              Dynasty collect endpoint terrain resources; food converts to cash
              and storage overflow sells automatically.
            </p>
            <p>
              Tap a completed land route to progressively convert it to rail.
              Each land cell costs $500 and one of six development moves; a
              bridge converts atomically per occupied cell. Merchant and Dynasty
              also spend two stone and two iron per cell. The entire route must
              be rail before its revenue doubles, production triples, and
              maintenance becomes $75 per cell.
            </p>
            <p>
              Land approaches are normal road placements. A declared river
              bridge is then built as one atomic action using one tile, two
              construction placements, and $500 per water cell; Merchant and
              Dynasty bridges also require two stone and two iron per water
              cell. A bridge may cross a perpendicular shipping lane without an
              extra fee, and the two routes remain independent.
            </p>
            <p>
              Two open route ends may cross a straight competitor road
              perpendicularly. The crossing uses two tiles, two placements, and
              $500; resource presets also use two stone and two iron. The
              networks remain independent.
            </p>
            <p>
              Merchant and Dynasty players may publish up to three public
              cash/material offers. Offered assets enter escrow immediately,
              reserved material still consumes storage, and local acceptance
              occurs only on the active player&apos;s turn without using an
              allowance. Unaccepted offers release before final scoring.
            </p>
            <p>
              The current card effects include Railway Conversion, Route
              Security, Production Boom, Construction Subsidy, Rapid/Major
              Construction, Legal Protection, Production Restriction, Cease and
              Desist, Hostile Takeover, and Corporate Takeover. Drawing is
              irreversible and uses the primary action; a card becomes eligible
              on a later own turn and retires after play.
            </p>
            <p>
              Connected Towns counts uniquely served towns plus the starting
              village. Gross Wealth counts fictional cash, materials, retained
              route tiles, and configured infrastructure value. Configured caps
              and the natural/countdown endgame preserve equal turns; exact ties
              share the victory.
            </p>
          </div>
        </CollapsiblePanel>
        <CollapsiblePanel
          title={`Turn history (${setup.events.length})`}
          className="mt-3"
        >
          <ol className="space-y-2 text-sm text-zinc-400">
            {[...setup.events]
              .reverse()
              .slice(0, 30)
              .map((event, index) => (
                <li key={`${event.type}-${index}`}>
                  <b className="text-zinc-300">
                    {describeTransportEvent(event, setup)}
                  </b>
                  {"turnNumber" in event ? ` · turn ${event.turnNumber}` : ""}
                </li>
              ))}
          </ol>
        </CollapsiblePanel>
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-dvh w-full max-w-5xl px-4 pb-[var(--tinesty-navigation-offset)] pt-[max(1rem,env(safe-area-inset-top))]">
      <header className="rounded-3xl border border-cyan-700/45 bg-gradient-to-br from-cyan-950/55 via-zinc-950 to-violet-950/40 p-6 shadow-xl">
        <p className="text-xs font-bold uppercase tracking-[0.24em] text-cyan-300">
          Phase 1 local setup
        </p>
        <h1 className="mt-2 text-3xl font-black tracking-tight text-zinc-100">
          <TinestyGameName prefix="Transport" />
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-300">
          Choose one of the 12 approved original Phase 1 maps. Every match pins
          its map version so later balance changes cannot alter a saved game.
        </p>
      </header>
      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(18rem,0.75fr)]">
        <section className="space-y-5 rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5">
          {!saveReady && (
            <p className="rounded-xl bg-zinc-950 p-3 text-sm text-zinc-400">
              Checking for a saved game…
            </p>
          )}
          {saveReady && saveError && (
            <p
              role="alert"
              className="rounded-xl bg-rose-950/70 p-3 text-sm text-rose-200 ring-1 ring-rose-800"
            >
              {saveError}
            </p>
          )}
          {saveReady && savedGame && !saveError && (
            <button
              type="button"
              onClick={() => {
                setPendingConnection(null);
                setPendingBridge(null);
                setPendingCrossing(null);
                setPendingShipping(null);
                setPendingFacility(null);
                setPendingFacilityUpgrade(null);
                setConstructionMode("road");
                setReadyPlayerKey("");
                setSelectedRouteId(null);
                setShowTurnReview(false);
                setActionError("");
                setSetup(savedGame);
              }}
              className="w-full rounded-xl bg-cyan-700 px-4 py-3 font-black text-white"
            >
              {savedGame.status === "completed"
                ? `View completed ${savedGame.roundNumber}-round game`
                : savedGame.status === "playing"
                  ? `Resume round ${savedGame.roundNumber} · turn ${savedGame.turnNumber}`
                  : `Resume village ${savedGame.selectionIndex + 1} of ${savedGame.players.length}`}
            </button>
          )}
          <LocalSeatSetup
            totalOptions={[2, 3, 4]}
            totalPlayers={playerCount}
            humanPlayers={humanPlayerCount}
            onTotalPlayersChange={setPlayerCount}
            onHumanPlayersChange={setHumanPlayerCount}
            computerDescription="Choose how many people will pass this device around. Remaining seats use deterministic computer opponents."
          />
          <GeneratedPlayerAvatars
            count={humanPlayerCount}
            identities={humanPlayerIdentities}
            onChange={setHumanPlayerIdentities}
          />
          <AiOpponentSetup
            configurations={computerPlayers}
            onChange={setAiPlayers}
          />
          <label className="flex items-start gap-3 rounded-xl bg-cyan-950/35 p-3 ring-1 ring-cyan-800/50">
            <input
              type="checkbox"
              checked={guidedTutorialEnabled}
              onChange={(event) => setGuidedTutorial(event.target.checked)}
              className="mt-0.5 size-5 accent-cyan-500"
            />
            <span>
              <span className="block text-sm font-bold text-cyan-100">
                Guided first-game tutorial
              </span>
              <span className="mt-1 block text-xs leading-5 text-zinc-400">
                Show the mechanical tutorial once before play. It can always be
                replayed from Rules and how to play.
              </span>
            </span>
          </label>
          <fieldset>
            <legend className="text-sm font-bold text-zinc-200">
              Complexity preset
            </legend>
            <div className="mt-2 grid gap-2">
              {TRANSPORT_PRESETS.map((choice) => (
                <button
                  key={choice}
                  type="button"
                  onClick={() => setPreset(choice)}
                  aria-pressed={preset === choice}
                  className={`rounded-xl p-3 text-left ring-1 ${preset === choice ? "bg-violet-700 text-white ring-violet-400" : "bg-zinc-950 text-zinc-300 ring-zinc-700"}`}
                >
                  <span className="block font-black capitalize">{choice}</span>
                  <span className="mt-1 block text-xs opacity-75">
                    {PRESET_DESCRIPTIONS[choice]}
                  </span>
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="text-sm font-bold text-zinc-200">Victory</legend>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {TRANSPORT_VICTORIES.map((choice) => (
                <button
                  key={choice}
                  type="button"
                  onClick={() => setVictory(choice)}
                  aria-pressed={victory === choice}
                  className={`rounded-xl px-3 py-3 font-black capitalize ${victory === choice ? "bg-emerald-700 text-white" : "bg-zinc-950 text-zinc-400 ring-1 ring-zinc-700"}`}
                >
                  {choice === "network" ? "Connected towns" : "Gross wealth"}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs leading-5 text-zinc-500">
              Current standings use the selected scoring rule. Empty-bank
              natural endgame and the player-seconded countdown are active.
            </p>
          </fieldset>
          <fieldset>
            <legend className="text-sm font-bold text-zinc-200">
              Geography
            </legend>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {TRANSPORT_GEOGRAPHY_FAMILIES.map((choice) => (
                <button
                  key={choice}
                  type="button"
                  onClick={() => setFamily(choice)}
                  aria-pressed={family === choice}
                  className={`rounded-xl px-2 py-3 text-xs font-black ${family === choice ? "bg-cyan-700 text-white" : "bg-zinc-950 text-zinc-400 ring-1 ring-zinc-700"}`}
                >
                  {FAMILY_LABELS[choice]}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="text-sm font-bold text-zinc-200">
              Town density
            </legend>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {TRANSPORT_DENSITIES.map((choice) => (
                <button
                  key={choice}
                  type="button"
                  onClick={() => {
                    setDensity(choice);
                    setRoundCap(
                      TRANSPORT_DENSITY_CONFIG[choice].defaultRoundCap,
                    );
                  }}
                  aria-pressed={density === choice}
                  className={`rounded-xl px-2 py-3 text-xs font-black capitalize ${density === choice ? "bg-amber-500 text-zinc-950" : "bg-zinc-950 text-zinc-400 ring-1 ring-zinc-700"}`}
                >
                  {choice}
                  <span className="mt-1 block font-normal">
                    {TRANSPORT_DENSITY_CONFIG[choice].townCount} towns
                  </span>
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="text-sm font-bold text-zinc-200">
              Maximum rounds
            </legend>
            <div className="mt-2 grid grid-cols-5 gap-2">
              {TRANSPORT_ROUND_CAPS.map((choice) => (
                <button
                  key={choice}
                  type="button"
                  onClick={() => setRoundCap(choice)}
                  aria-pressed={roundCap === choice}
                  className={`rounded-lg py-2 text-xs font-black ${roundCap === choice ? "bg-cyan-700 text-white" : "bg-zinc-950 text-zinc-500 ring-1 ring-zinc-700"}`}
                >
                  {choice === "unlimited" ? "∞" : choice}
                </button>
              ))}
            </div>
          </fieldset>
        </section>
        <aside className="h-fit rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-300">
            Approved Phase 1 map
          </p>
          <h2 className="mt-2 text-xl font-black text-white">{map.name}</h2>
          <p className="mt-1 text-sm text-zinc-400">
            {FAMILY_LABELS[family]} · {density}
          </p>
          <div className="mt-4">
            <TransportMapBoard map={map} />
          </div>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-zinc-500">Board</dt>
              <dd className="font-bold text-white">
                {TRANSPORT_RULES.boardWidth} × {TRANSPORT_RULES.boardHeight}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-zinc-500">Towns</dt>
              <dd className="font-bold text-white">
                {densityConfig.townCount}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-zinc-500">Declared bridge spans</dt>
              <dd className="font-bold text-white">{map.bridgeSpans.length}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-zinc-500">Tile bank</dt>
              <dd className="font-bold text-white">
                {densityConfig.tileBankCount}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-zinc-500">Starting cash</dt>
              <dd className="font-bold text-white">$10,000</dd>
            </div>
          </dl>
          {map.bridgeSpans.length > 0 && (
            <p className="mt-3 text-xs leading-5 text-cyan-200">
              <span className="mr-2 inline-block size-2 rounded-sm bg-cyan-600 ring-1 ring-cyan-300" />
              Brighter water cells are declared bridge spans.
            </p>
          )}
          <p className="mt-4 text-xs font-bold uppercase tracking-[0.16em] text-zinc-500">
            Full preset definition
          </p>
          <div className="mt-2 flex flex-wrap gap-2 text-xs">
            {Object.entries(features)
              .filter(([, enabled]) => enabled)
              .map(([feature]) => (
                <span
                  key={feature}
                  className="rounded-full bg-violet-500/15 px-2.5 py-1 font-semibold capitalize text-violet-200 ring-1 ring-violet-500/30"
                >
                  {feature.replace(/([A-Z])/g, " $1")}
                </span>
              ))}
          </div>
          <p className="mt-3 rounded-xl bg-emerald-950/55 p-3 text-xs leading-5 text-emerald-200 ring-1 ring-emerald-800/60">
            Automated map audit: every town is reachable through land, declared
            bridges, or port shipping. Names and layouts are approved for the
            Phase 1 playtest set.
          </p>
          <button
            type="button"
            onClick={() => startCandidate()}
            className="mt-6 w-full rounded-xl bg-cyan-600 px-4 py-3 font-black text-white"
          >
            Start game
          </button>
          <p className="mt-3 text-xs leading-5 text-zinc-500">
            This starts local village selection with the immutable map version
            shown below.
          </p>
          <p className="mt-3 font-mono text-[0.65rem] text-zinc-600">
            {config.rulesVersion} · {map.version}
          </p>
        </aside>
      </div>
    </main>
  );
}
