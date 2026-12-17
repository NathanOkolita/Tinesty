"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAppState } from "@/components/AppState";
import { aiPresentationDelay } from "@/lib/aiPresentation";
import { useAiTurnAdvance } from "@/lib/aiTurnAdvance";
import {
  acknowledgeInvestmentDynastyMergerResult,
  advanceInvestmentDynastyComputer,
  buyInvestmentDynastyShare,
  canEndInvestmentDynastyGame,
  chooseInvestmentDynastyMergerNext,
  chooseInvestmentDynastySplitRetained,
  createInvestmentDynastyFromSplit,
  createInvestmentDynastySetup,
  dynastySharePrice,
  endInvestmentDynastyGame,
  exchangeUnplayableInvestmentDynastyTile,
  finishInvestmentDynastyPurchases,
  foundInvestmentDynasty,
  INVESTMENT_DYNASTY_COLORS,
  INVESTMENT_DYNASTY_RULES,
  isInvestmentDynastyTilePlayable,
  investmentDynastyComputerActionKey,
  playInvestmentDynastyTile,
  resolveInvestmentDynastyMerger,
  resolveInvestmentDynastyMergerShares,
  restartInvestmentDynasty,
  restartInvestmentDynastyFromSplit,
  startInvestmentDynastyGame,
  validateInvestmentDynastyGameState,
  type Coordinate,
  type InvestmentDynastyGameState,
  type InvestmentDynastyColor,
  type InvestmentDynastyMode,
} from "@/lib/investmentDynasty";
import { TinestyGameName } from "@/components/TinestyGameName";
import { CollapsiblePanel } from "@/components/CollapsiblePanel";
import { useLocalGameSession } from "@/components/useLocalGameSession";
import { useLocalCareerResults } from "@/components/useLocalCareerResult";
import { LocalSeatSetup } from "@/components/LocalSeatSetup";
import { GeneratedPlayerAvatars } from "@/components/GeneratedPlayerAvatars";
import { LocalGameResultPanel } from "@/components/LocalGameResultPanel";
import { LocalGameResultActions } from "@/components/LocalGameResultActions";
import { LocalGameLeaveButton } from "@/components/LocalGameLeaveButton";
import { LocalHumanHandoffPanel } from "@/components/LocalHumanHandoffPanel";
import { AiOpponentSetup } from "@/components/AiOpponentSetup";
import { AiOpponentBadge } from "@/components/AiOpponentBadge";
import { AiTurnPanel } from "@/components/AiTurnPanel";
import { TinestyPlayerAvatar } from "@/components/PlayerAvatar";
import { LOCAL_STORAGE_KEYS } from "@/lib/storageCompatibility";
import { requiresLocalHumanHandoff } from "@/lib/localHumanPlayers";
import { generatePlayerIdentities } from "@/lib/playerIdentities";
import {
  randomizedAiSeatConfigurations,
  reconcileAiSeatConfigurations,
} from "@/lib/aiRoster";
import {
  localCareerCompletionKey,
  localCareerSeatProfiles,
} from "@/lib/localCareer";

const GUIDED_PROMPTS_STORAGE_KEY = LOCAL_STORAGE_KEYS.investmentGuidedPrompts;
const GUIDED_INTRO_SEEN_STORAGE_KEY =
  LOCAL_STORAGE_KEYS.investmentGuidedIntroSeen;

function investmentSaveStatus(game: InvestmentDynastyGameState) {
  return game.gameResult ? ("completed" as const) : ("active" as const);
}

const DYNASTY_TILE_STYLES: Record<InvestmentDynastyColor, string> = {
  violet: "border-violet-300 bg-violet-700 text-white",
  blue: "border-blue-300 bg-blue-700 text-white",
  emerald: "border-emerald-300 bg-emerald-700 text-white",
  rose: "border-rose-300 bg-rose-700 text-white",
  orange: "border-orange-300 bg-orange-600 text-white",
  cyan: "border-cyan-300 bg-cyan-700 text-white",
};

const DYNASTY_COLOR_BUTTONS: Record<InvestmentDynastyColor, string> = {
  violet: "bg-violet-600 ring-violet-300",
  blue: "bg-blue-600 ring-blue-300",
  emerald: "bg-emerald-600 ring-emerald-300",
  rose: "bg-rose-600 ring-rose-300",
  orange: "bg-orange-500 ring-orange-200",
  cyan: "bg-cyan-600 ring-cyan-300",
};

function money(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

function mergerRoleLabel(
  role: "majority" | "tied-majority" | "minority" | "tied-minority",
) {
  return role
    .split("-")
    .map((word) => `${word[0]!.toUpperCase()}${word.slice(1)}`)
    .join(" ");
}

function InvestmentDynastyRulesReference() {
  return (
    <div className="space-y-4 text-sm leading-6 text-zinc-300">
      <section>
        <h3 className="font-black text-white">Objective</h3>
        <p>
          Finish with the most money. A player in debt cannot win. Final money
          includes cash, shareholder bonuses, and the value of shares in active
          dynasties.
        </p>
      </section>
      <section>
        <h3 className="font-black text-white">Your turn</h3>
        <ol className="ml-5 list-decimal space-y-1">
          <li>
            Play one highlighted coordinate tile. Playing an occupied coordinate
            removes that board tile.
          </li>
          <li>
            If an unplayable tile is marked red, you may exchange one tile and
            redraw until it is playable.
          </li>
          <li>
            After playing, buy up to three total shares from active dynasties,
            then finish the turn.
          </li>
        </ol>
      </section>
      <section>
        <h3 className="font-black text-white">Forming and growing dynasties</h3>
        <p>
          Two or more orthogonally connected tiles form a dynasty. Diagonal
          tiles do not connect. A new dynasty uses one of six permanent slots,
          starts at a $200, $300, or $400 base share price, and awards its
          founder one available share. Each tile beyond the first two raises its
          share price by $100.
        </p>
      </section>
      <section>
        <h3 className="font-black text-white">Mergers and splits</h3>
        <p>
          Connecting dynasties merges the smaller into the larger unless both
          have at least 12 tiles. Majority and minority shareholders receive
          bonuses based on the absorbed dynasty&apos;s share price; if there is
          no minority holder, the majority holder receives both awards.
          Shareholders may then keep, sell, or exchange absorbed shares
          two-for-one. Removing a dynasty tile can split or dissolve it; any new
          connected group needs an available dynasty slot.
        </p>
      </section>
      <section>
        <h3 className="font-black text-white">Ending the game</h3>
        <p>
          The current player may choose to end when a dynasty reaches 40 tiles,
          or when every active dynasty is safe and no new dynasty can be formed.
          Final majority and minority bonuses are awarded, active shares are
          cashed out, and the highest eligible bank wins.
        </p>
      </section>
      <p className="rounded-xl bg-amber-400/10 p-3 text-xs text-amber-200 ring-1 ring-amber-500/30">
        Safe dynasties have 12 or more tiles and cannot be absorbed in a merger
        with another safe dynasty. Debt is limited to half the game&apos;s
        starting capital.
      </p>
    </div>
  );
}

function DynastyShareDistribution({
  dynasty,
  players,
}: {
  dynasty: InvestmentDynastyGameState["dynasties"][number];
  players: InvestmentDynastyGameState["players"];
}) {
  const holders = players.filter(
    (player) => (player.shares[dynasty.id] ?? 0) > 0,
  );
  const issuedShares =
    INVESTMENT_DYNASTY_RULES.sharesPerDynasty - dynasty.availableShares;
  return (
    <div className="mt-3 rounded-xl bg-zinc-950/80 p-3 ring-1 ring-zinc-800">
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="font-bold text-zinc-300">
          Player-owned: {issuedShares}
        </span>
        <span className="font-bold text-emerald-300">
          Available: {dynasty.availableShares}
        </span>
      </div>
      {holders.length > 0 ? (
        <ul className="mt-2 space-y-1.5">
          {holders
            .sort(
              (left, right) =>
                (right.shares[dynasty.id] ?? 0) -
                (left.shares[dynasty.id] ?? 0),
            )
            .map((player) => (
              <li
                key={player.id}
                className="flex items-center justify-between gap-3 text-sm"
              >
                <span className="truncate text-zinc-300">{player.name}</span>
                <span className="shrink-0 font-black text-amber-300">
                  {player.shares[dynasty.id]} shares
                </span>
              </li>
            ))}
        </ul>
      ) : (
        <p className="mt-2 text-xs text-zinc-500">
          No players currently own shares.
        </p>
      )}
    </div>
  );
}

function InvestmentDynastyBoard({
  board,
  dynasties,
  playableCoordinates,
  exchangeableCoordinates = [],
  canPlay,
  onSelect,
  onInspectDynasty,
  compact = false,
}: {
  board: Record<string, string | null>;
  dynasties: InvestmentDynastyGameState["dynasties"];
  playableCoordinates: readonly Coordinate[];
  exchangeableCoordinates?: readonly Coordinate[];
  canPlay: boolean;
  onSelect: (coordinate: Coordinate) => void;
  onInspectDynasty?: (dynastyId: string) => void;
  compact?: boolean;
}) {
  return (
    <div
      className={`mx-auto min-w-0 rounded-2xl border border-zinc-800 bg-zinc-900/55 p-2 sm:p-3 ${compact ? "w-[min(100%,calc(66.667dvh-10.667rem))]" : "w-full"}`}
    >
      <div
        className="grid gap-1"
        style={{
          gridTemplateColumns: `repeat(${INVESTMENT_DYNASTY_RULES.columns.length}, minmax(0, 1fr))`,
        }}
      >
        {Array.from(
          { length: INVESTMENT_DYNASTY_RULES.rowCount },
          (_, rowIndex) => {
            const row = rowIndex + 1;
            return INVESTMENT_DYNASTY_RULES.columns.map((column) => {
              const coordinate = `${column}${row}` as Coordinate;
              const playableCount = playableCoordinates.filter(
                (candidate) => candidate === coordinate,
              ).length;
              const playable = playableCount > 0;
              const exchangeable = exchangeableCoordinates.includes(coordinate);
              const occupied = board[coordinate] != null;
              const dynasty = dynasties.find(
                (candidate) => candidate.id === board[coordinate],
              );
              return (
                <button
                  key={coordinate}
                  type="button"
                  aria-label={`${coordinate}${playable ? (exchangeable ? ", unplayable tile available to exchange" : ", playable tile in your hand") : ""}`}
                  data-playable={playable && canPlay}
                  onClick={() =>
                    playable && canPlay
                      ? onSelect(coordinate)
                      : dynasty && onInspectDynasty
                        ? onInspectDynasty(dynasty.id)
                        : onSelect(coordinate)
                  }
                  className={`relative aspect-square min-w-0 rounded-md border text-xs font-black transition sm:text-sm ${occupied || playable ? "tinesty-raised-tile tinesty-tile-button" : ""} ${dynasty ? `${DYNASTY_TILE_STYLES[dynasty.color]} shadow-sm` : occupied ? "border-zinc-300 bg-zinc-500 text-white" : "border-zinc-700 bg-zinc-950/90 text-zinc-600"} ${playable ? (canPlay ? (exchangeable ? "z-10 cursor-pointer ring-2 ring-rose-400 shadow-[0_0_14px_rgba(251,113,133,0.5)]" : "z-10 cursor-pointer ring-2 ring-amber-300 shadow-[0_0_14px_rgba(251,191,36,0.5)]") : "ring-2 ring-amber-300/50") : dynasty && onInspectDynasty ? "cursor-pointer" : "cursor-default"}`}
                >
                  {coordinate}
                  {playableCount > 1 && (
                    <span className="absolute -right-1 -top-1 rounded-full bg-amber-300 px-1 text-[0.55rem] leading-4 text-zinc-950">
                      ×{playableCount}
                    </span>
                  )}
                </button>
              );
            });
          },
        )}
      </div>
    </div>
  );
}

export function InvestmentDynastySetupScreen() {
  const { aiAnimationSpeed } = useAppState();
  const [mode, setMode] = useState<InvestmentDynastyMode>("offline");
  const [playerCount, setPlayerCount] = useState(2);
  const [humanPlayerCount, setHumanPlayerCount] = useState(2);
  const [humanPlayerIdentities, setHumanPlayerIdentities] = useState(() =>
    generatePlayerIdentities(4, () => 0),
  );
  const humanPlayerNames = humanPlayerIdentities.map(({ displayName }) => displayName);
  const [aiPlayers, setAiPlayers] = useState(() =>
    randomizedAiSeatConfigurations(4),
  );
  const [startingCapital, setStartingCapital] = useState<number>(
    INVESTMENT_DYNASTY_RULES.defaultStartingCapital,
  );
  const [setup, setSetup] = useState<InvestmentDynastyGameState | null>(null);
  const [foundingColor, setFoundingColor] =
    useState<InvestmentDynastyColor>("violet");
  const [foundingPrice, setFoundingPrice] = useState<200 | 300 | 400>(200);
  const [foundingDynastyId, setFoundingDynastyId] = useState<string | null>(
    null,
  );
  const [gameError, setGameError] = useState<string | null>(null);
  const [inspectedPlayerId, setInspectedPlayerId] = useState<string | null>(
    null,
  );
  const [inspectedDynastyId, setInspectedDynastyId] = useState<string | null>(
    null,
  );
  const [exchangeCoordinate, setExchangeCoordinate] =
    useState<Coordinate | null>(null);
  const [showEndGameConfirmation, setShowEndGameConfirmation] = useState(false);
  const [showGameOverCelebration, setShowGameOverCelebration] = useState(false);
  const [guidedPromptsEnabled, setGuidedPromptsEnabled] = useState(() =>
    typeof window === "undefined"
      ? true
      : window.localStorage.getItem(GUIDED_PROMPTS_STORAGE_KEY) !== "false",
  );
  const [showGuidedIntro, setShowGuidedIntro] = useState(false);
  const [acknowledgedHandoffKey, setAcknowledgedHandoffKey] = useState<
    string | null
  >(null);
  const [mergerAllocation, setMergerAllocation] = useState<{
    key: string;
    keep: number;
    sell: number;
    exchange: number;
  } | null>(null);
  const [purchasePlan, setPurchasePlan] = useState<{
    key: string;
    shares: Record<string, number>;
  } | null>(null);
  const {
    activeLocalPlayer,
    localProfiles,
    savedGame,
    ready: saveReady,
    error: saveError,
  } = useLocalGameSession({
    gameId: "investment-dynasty",
    rulesVersion: INVESTMENT_DYNASTY_RULES.version,
    game: setup?.mode === "offline" ? setup : null,
    validate: validateInvestmentDynastyGameState,
    status: investmentSaveStatus,
    progressLabel:
      setup?.mode === "offline" ? `Turn ${setup.turnNumber}` : undefined,
  });

  const currentPlayer = setup
    ? (setup.players.find(
        (player) => player.id === setup.turnOrder[setup.currentTurnIndex],
      ) ?? null)
    : null;
  const computerPlayers = reconcileAiSeatConfigurations(
    aiPlayers,
    playerCount - humanPlayerCount,
  );
  const careerResults = useMemo(() => {
    if (!setup?.gameResult) return null;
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
      const final = setup.gameResult!.players.find(
        ({ playerId }) => playerId === player.id,
      );
      if (!final) return [];
      const won = setup.gameResult!.winnerIds.includes(player.id);
      return [
        {
          profileId,
          result: {
            gameId: "investment-dynasty",
            completionKey: localCareerCompletionKey(
              "investment-dynasty",
              setup,
            ),
            won,
            personalBest: {
              label: "Highest final bank",
              value: final.finalBank,
              unit: "dollars",
              direction: "max" as const,
            },
            achievementIds: won ? ["investment-dynasty:top-dynasty"] : [],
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
  const mergerDecisionPlayerId = setup?.pendingMerger?.currentAbsorbedId
    ? (setup.pendingMerger.shareholderIds[
        setup.pendingMerger.currentShareholderIndex
      ] ?? null)
    : (setup?.pendingMerger?.initiatorId ?? null);
  const interactionPlayerId =
    mergerDecisionPlayerId ??
    setup?.pendingSplit?.initiatorId ??
    setup?.pendingFounding?.founderId ??
    setup?.pendingPurchase?.playerId ??
    currentPlayer?.id ??
    null;
  const interactionPlayer =
    setup?.players.find((player) => player.id === interactionPlayerId) ?? null;
  const humanPlayers =
    setup?.players.filter((player) => player.kind === "human") ?? [];
  const handoffKey =
    setup && interactionPlayer
      ? `${setup.turnNumber}:${interactionPlayer.id}`
      : null;
  const requiresHandoff = Boolean(
    setup?.mode === "offline" &&
    requiresLocalHumanHandoff({
      humanPlayerCount: humanPlayers.length,
      activePlayerIsHuman: interactionPlayer?.kind === "human",
      acknowledged: acknowledgedHandoffKey === handoffKey,
    }),
  );
  const activeHumanPlayer =
    currentPlayer?.kind === "human" ? currentPlayer : null;
  const displayedHumanPlayer =
    activeHumanPlayer ?? (humanPlayers.length === 1 ? humanPlayers[0]! : null);
  const purchasePlayer =
    setup?.players.find(
      (player) => player.id === setup.pendingPurchase?.playerId,
    ) ?? null;
  const purchasePlanKey = setup?.pendingPurchase
    ? `${setup.turnNumber}:${setup.pendingPurchase.playerId}`
    : "";
  const activePurchasePlan =
    purchasePlan?.key === purchasePlanKey
      ? purchasePlan
      : { key: purchasePlanKey, shares: {} };
  const selectedPurchaseCount = Object.values(activePurchasePlan.shares).reduce(
    (total, count) => total + count,
    0,
  );
  const selectedPurchaseCost =
    setup?.dynasties.reduce(
      (total, dynasty) =>
        total +
        (activePurchasePlan.shares[dynasty.id] ?? 0) *
          (dynasty.active
            ? dynastySharePrice(dynasty.baseSharePrice, dynasty.tiles.length)
            : 0),
      0,
    ) ?? 0;
  const playableCoordinates = displayedHumanPlayer?.hand ?? [];
  const canPlay =
    Boolean(activeHumanPlayer) &&
    !requiresHandoff &&
    !setup?.pendingFounding &&
    !setup?.pendingMerger &&
    !setup?.pendingSplit &&
    !setup?.pendingPurchase &&
    !setup?.gameResult;
  const canChooseToEndGame = Boolean(
    setup && canPlay && canEndInvestmentDynastyGame(setup),
  );
  const unplayableHandCoordinates =
    setup && activeHumanPlayer && canPlay
      ? activeHumanPlayer.hand.filter(
          (_, index) =>
            !isInvestmentDynastyTilePlayable(
              setup,
              activeHumanPlayer.id,
              index,
            ),
        )
      : [];
  const availableFoundingColors = INVESTMENT_DYNASTY_COLORS.filter(
    (color) => !setup?.dynasties.some((dynasty) => dynasty.color === color),
  );
  const effectiveFoundingColor = availableFoundingColors.includes(foundingColor)
    ? foundingColor
    : (availableFoundingColors[0] ?? foundingColor);
  const dissolvedDynasties =
    setup?.dynasties.filter((dynasty) => !dynasty.active) ?? [];
  const canCreateNewDynasty =
    (setup?.dynasties.length ?? 0) < INVESTMENT_DYNASTY_RULES.maximumDynasties;
  const effectiveFoundingDynastyId = dissolvedDynasties.some(
    (dynasty) => dynasty.id === foundingDynastyId,
  )
    ? foundingDynastyId
    : canCreateNewDynasty
      ? null
      : (dissolvedDynasties[0]?.id ?? null);
  const firstPlayer = useMemo(() => {
    if (!setup) return null;
    return (
      setup.players.find((player) => player.id === setup.turnOrder[0]) ?? null
    );
  }, [setup]);
  const inspectedPlayer =
    setup?.players.find((player) => player.id === inspectedPlayerId) ?? null;
  const inspectedDynasty =
    setup?.dynasties.find((dynasty) => dynasty.id === inspectedDynastyId) ??
    null;
  const mergerDecisionPlayer =
    setup?.players.find((player) => player.id === mergerDecisionPlayerId) ??
    null;
  const computerInteractionPlayer = setup?.pendingMerger
    ? mergerDecisionPlayer?.kind === "computer"
      ? mergerDecisionPlayer
      : null
    : currentPlayer?.kind === "computer"
      ? currentPlayer
      : null;
  const mergerSurvivor =
    setup?.dynasties.find(
      (dynasty) => dynasty.id === setup.pendingMerger?.survivorId,
    ) ?? null;
  const mergerAbsorbed =
    setup?.dynasties.find(
      (dynasty) => dynasty.id === setup.pendingMerger?.currentAbsorbedId,
    ) ?? null;
  const mergerOwnedShares =
    mergerAbsorbed && mergerDecisionPlayer
      ? (mergerDecisionPlayer.shares[mergerAbsorbed.id] ?? 0)
      : 0;
  const mergerAllocationKey =
    mergerAbsorbed && mergerDecisionPlayer
      ? `${mergerAbsorbed.id}:${mergerDecisionPlayer.id}`
      : "";
  const activeMergerAllocation =
    mergerAllocation?.key === mergerAllocationKey
      ? mergerAllocation
      : { key: mergerAllocationKey, keep: 0, sell: 0, exchange: 0 };
  const mergerAllocatedShares =
    activeMergerAllocation.keep +
    activeMergerAllocation.sell +
    activeMergerAllocation.exchange * 2;
  const mergerUnallocatedShares = mergerOwnedShares - mergerAllocatedShares;
  const maximumMergerExchanges = mergerSurvivor
    ? Math.min(
        Math.floor(mergerOwnedShares / 2),
        mergerSurvivor.availableShares,
      )
    : 0;

  const createSetup = (replaceCompleted = false) => {
    if (
      !replaceCompleted &&
      mode === "offline" &&
      saveReady &&
      savedGame &&
      !savedGame.gameResult &&
      !window.confirm(
        "Create a new Investment Tinesty game and replace the saved session?",
      )
    )
      return;
    setSetup(
      startInvestmentDynastyGame(
        createInvestmentDynastySetup({
          mode,
          playerCount,
          humanPlayerCount: mode === "offline" ? humanPlayerCount : 1,
          humanPlayerNames:
            mode === "offline"
              ? humanPlayerNames.slice(0, humanPlayerCount)
              : undefined,
          humanPlayerIdentities:
            mode === "offline"
              ? humanPlayerIdentities.slice(0, humanPlayerCount)
              : undefined,
          aiPlayers: mode === "offline" ? computerPlayers : undefined,
          startingCapital,
        }),
      ),
    );
    setAcknowledgedHandoffKey(null);
    if (guidedPromptsEnabled) {
      setShowGuidedIntro(
        window.localStorage.getItem(GUIDED_INTRO_SEEN_STORAGE_KEY) !== "true",
      );
    }
    setGameError(null);
  };

  const setGuidedPrompts = (enabled: boolean) => {
    setGuidedPromptsEnabled(enabled);
    window.localStorage.setItem(GUIDED_PROMPTS_STORAGE_KEY, String(enabled));
    if (enabled) {
      window.localStorage.removeItem(GUIDED_INTRO_SEEN_STORAGE_KEY);
      if (setup) setShowGuidedIntro(true);
    } else {
      setShowGuidedIntro(false);
    }
  };

  const dismissGuidedIntro = () => {
    window.localStorage.setItem(GUIDED_INTRO_SEEN_STORAGE_KEY, "true");
    setShowGuidedIntro(false);
  };

  const startOver = () => {
    setSetup(null);
    setGameError(null);
    setInspectedPlayerId(null);
    setInspectedDynastyId(null);
    setExchangeCoordinate(null);
    setShowEndGameConfirmation(false);
    setShowGameOverCelebration(false);
    setAcknowledgedHandoffKey(null);
  };

  const resumeOfflineGame = () => {
    try {
      if (!savedGame) {
        setGameError("No saved offline game was found on this device.");
        return;
      }
      setSetup(savedGame);
      setAcknowledgedHandoffKey(null);
      if (guidedPromptsEnabled) {
        setShowGuidedIntro(
          window.localStorage.getItem(GUIDED_INTRO_SEEN_STORAGE_KEY) !== "true",
        );
      }
      setGameError(null);
    } catch {
      setGameError("The saved offline game could not be opened.");
    }
  };

  const adjustMergerAllocation = (
    field: "keep" | "sell" | "exchange",
    change: -1 | 1,
  ) => {
    const cost = field === "exchange" ? 2 : 1;
    const currentValue = activeMergerAllocation[field];
    if (change < 0 && currentValue === 0) return;
    if (change > 0 && mergerUnallocatedShares < cost) return;
    if (
      field === "exchange" &&
      change > 0 &&
      currentValue >= maximumMergerExchanges
    )
      return;
    setMergerAllocation({
      ...activeMergerAllocation,
      [field]: currentValue + change,
    });
  };

  const playSelectedTile = (coordinate: Coordinate) => {
    if (!setup || !activeHumanPlayer || !canPlay) return;
    const handIndex = activeHumanPlayer.hand.indexOf(coordinate);
    if (handIndex < 0) return;
    if (
      !isInvestmentDynastyTilePlayable(setup, activeHumanPlayer.id, handIndex)
    ) {
      if (!setup.exchangedThisTurn) setExchangeCoordinate(coordinate);
      else setGameError("You have already exchanged a tile this turn.");
      return;
    }
    try {
      setSetup(
        playInvestmentDynastyTile(setup, activeHumanPlayer.id, handIndex),
      );
      setGameError(null);
    } catch (error) {
      setGameError(
        error instanceof Error ? error.message : "That tile cannot be played.",
      );
    }
  };

  const confirmExchange = () => {
    if (!setup || !exchangeCoordinate || !activeHumanPlayer) return;
    const handIndex = activeHumanPlayer.hand.indexOf(exchangeCoordinate);
    if (handIndex < 0) return;
    try {
      setSetup(
        exchangeUnplayableInvestmentDynastyTile(
          setup,
          activeHumanPlayer.id,
          handIndex,
        ),
      );
      setExchangeCoordinate(null);
      setGameError(null);
    } catch (error) {
      setGameError(
        error instanceof Error
          ? error.message
          : "The tile could not be exchanged.",
      );
    }
  };

  const confirmFounding = () => {
    if (!setup?.pendingFounding) return;
    try {
      setSetup(
        effectiveFoundingDynastyId
          ? restartInvestmentDynasty(
              setup,
              setup.pendingFounding.founderId,
              effectiveFoundingDynastyId,
            )
          : foundInvestmentDynasty(
              setup,
              setup.pendingFounding.founderId,
              effectiveFoundingColor,
              foundingPrice,
            ),
      );
      setFoundingDynastyId(null);
      setGameError(null);
    } catch (error) {
      setGameError(
        error instanceof Error
          ? error.message
          : "The dynasty could not be created.",
      );
    }
  };

  const adjustPurchasePlan = (dynastyId: string, change: -1 | 1) => {
    if (
      !setup?.pendingPurchase ||
      !purchasePlayer ||
      purchasePlayer.kind !== "human"
    )
      return;
    const dynasty = setup.dynasties.find(
      (candidate) => candidate.id === dynastyId,
    );
    if (!dynasty?.active) return;
    const current = activePurchasePlan.shares[dynastyId] ?? 0;
    if (change < 0 && current === 0) return;
    if (change > 0) {
      const price = dynastySharePrice(
        dynasty.baseSharePrice,
        dynasty.tiles.length,
      );
      if (selectedPurchaseCount >= setup.pendingPurchase.remainingShares)
        return;
      if (current >= dynasty.availableShares) return;
      if (
        purchasePlayer.bank - selectedPurchaseCost - price <
        -setup.startingCapital * 0.5
      )
        return;
    }
    const nextCount = current + change;
    const nextShares = { ...activePurchasePlan.shares };
    if (nextCount === 0) delete nextShares[dynastyId];
    else nextShares[dynastyId] = nextCount;
    setPurchasePlan({ key: purchasePlanKey, shares: nextShares });
    setGameError(null);
  };

  const buySelectedShares = () => {
    if (
      !setup ||
      purchasePlayer?.kind !== "human" ||
      selectedPurchaseCount === 0
    )
      return;
    try {
      let nextSetup = setup;
      for (const dynasty of setup.dynasties) {
        const quantity = activePurchasePlan.shares[dynasty.id] ?? 0;
        for (let count = 0; count < quantity; count++) {
          nextSetup = buyInvestmentDynastyShare(
            nextSetup,
            purchasePlayer.id,
            dynasty.id,
          );
        }
      }
      setSetup(nextSetup);
      setPurchasePlan(null);
      setGameError(null);
    } catch (error) {
      setGameError(
        error instanceof Error
          ? error.message
          : "The selected shares could not be purchased.",
      );
    }
  };

  const finishPurchases = () => {
    if (!setup || purchasePlayer?.kind !== "human" || selectedPurchaseCount > 0)
      return;
    try {
      setSetup(finishInvestmentDynastyPurchases(setup, purchasePlayer.id));
      setPurchasePlan(null);
      setGameError(null);
    } catch (error) {
      setGameError(
        error instanceof Error
          ? error.message
          : "The purchase phase could not be finished.",
      );
    }
  };

  const finishGame = () => {
    if (!setup || !activeHumanPlayer) return;
    try {
      const finishedGame = endInvestmentDynastyGame(
        setup,
        activeHumanPlayer.id,
      );
      setSetup(finishedGame);
      setShowEndGameConfirmation(false);
      setShowGameOverCelebration(true);
      setGameError(null);
    } catch (error) {
      setGameError(
        error instanceof Error ? error.message : "The game could not be ended.",
      );
    }
  };

  const chooseMergerSurvivor = (dynastyId: string) => {
    if (!setup) return;
    try {
      setSetup(resolveInvestmentDynastyMerger(setup, dynastyId));
      setGameError(null);
    } catch (error) {
      setGameError(
        error instanceof Error
          ? error.message
          : "The merger could not be resolved.",
      );
    }
  };

  const chooseMergerNext = (dynastyId: string) => {
    if (!setup) return;
    try {
      setSetup(chooseInvestmentDynastyMergerNext(setup, dynastyId));
      setGameError(null);
    } catch (error) {
      setGameError(
        error instanceof Error
          ? error.message
          : "The next dynasty could not be selected.",
      );
    }
  };

  const confirmMergerShares = () => {
    if (!setup || mergerDecisionPlayer?.kind !== "human") return;
    try {
      setSetup(
        resolveInvestmentDynastyMergerShares(
          setup,
          mergerDecisionPlayer.id,
          activeMergerAllocation.keep,
          activeMergerAllocation.sell,
          activeMergerAllocation.exchange,
        ),
      );
      setGameError(null);
    } catch (error) {
      setGameError(
        error instanceof Error
          ? error.message
          : "The share decision could not be completed.",
      );
    }
  };

  const acknowledgeMergerResult = () => {
    if (!setup) return;
    try {
      setSetup(acknowledgeInvestmentDynastyMergerResult(setup));
      setGameError(null);
    } catch (error) {
      setGameError(
        error instanceof Error
          ? error.message
          : "The merger result could not be closed.",
      );
    }
  };

  const chooseSplitRetained = (coordinate: Coordinate) => {
    if (!setup?.pendingSplit) return;
    try {
      setSetup(chooseInvestmentDynastySplitRetained(setup, coordinate));
      setGameError(null);
    } catch (error) {
      setGameError(
        error instanceof Error
          ? error.message
          : "The dynasty section could not be selected.",
      );
    }
  };

  const confirmSplitDynasty = () => {
    if (!setup?.pendingSplit) return;
    try {
      setSetup(
        effectiveFoundingDynastyId
          ? restartInvestmentDynastyFromSplit(
              setup,
              setup.pendingSplit.initiatorId,
              effectiveFoundingDynastyId,
            )
          : createInvestmentDynastyFromSplit(
              setup,
              setup.pendingSplit.initiatorId,
              effectiveFoundingColor,
              foundingPrice,
            ),
      );
      setFoundingDynastyId(null);
      setGameError(null);
    } catch (error) {
      setGameError(
        error instanceof Error
          ? error.message
          : "The split dynasty could not be assigned.",
      );
    }
  };

  const performComputerAction = useCallback(() => {
    if (!setup) return;
    const next = advanceInvestmentDynastyComputer(setup).state;
    if (!setup.gameResult && next.gameResult) setShowGameOverCelebration(true);
    setSetup(next);
  }, [setup]);
  const advanceComputer = useAiTurnAdvance({
    enabled: Boolean(
      setup &&
      computerInteractionPlayer &&
      !setup.gameResult &&
      !(setup.mergerResult && !setup.pendingMerger),
    ),
    turnKey: setup ? investmentDynastyComputerActionKey(setup) : "",
    delayMs: aiPresentationDelay(aiAnimationSpeed),
    onAdvance: performComputerAction,
  });

  return (
    <main className="mx-auto min-h-dvh w-full max-w-5xl px-3 pb-[var(--tinesty-navigation-offset)] pt-[max(1rem,env(safe-area-inset-top))] sm:px-5">
      {!setup ? (
        <>
          <header className="rounded-3xl border border-amber-700/40 bg-gradient-to-br from-amber-950/50 via-zinc-950 to-violet-950/40 p-5 shadow-xl sm:p-7">
            <p className="text-xs font-bold uppercase tracking-[0.24em] text-amber-300">
              Tinesty strategy
            </p>
            <h1 className="mt-1 text-3xl font-black tracking-tight text-zinc-100">
              <TinestyGameName prefix="Investment" />
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-300 sm:text-base">
              Build dynasties, invest at the right moment, and finish with the
              strongest bank.
            </p>
            <p className="mt-3 inline-flex rounded-full bg-amber-400/10 px-3 py-1 text-xs font-semibold text-amber-200 ring-1 ring-amber-500/30">
              Early playable foundation · rules{" "}
              {INVESTMENT_DYNASTY_RULES.version}
            </p>
          </header>

          <section className="mt-5 grid gap-5 lg:grid-cols-[minmax(18rem,22rem)_1fr]">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-4">
              <h2 className="text-lg font-bold text-zinc-100">Create a game</h2>

              <fieldset className="mt-4">
                <legend className="text-sm font-semibold text-zinc-300">
                  Play mode
                </legend>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {(["offline", "online"] as const).map((choice) => (
                    <button
                      key={choice}
                      type="button"
                      onClick={() => setMode(choice)}
                      className={`rounded-xl px-3 py-3 text-sm font-bold capitalize ring-1 transition ${mode === choice ? "bg-violet-600 text-white ring-violet-400" : "bg-zinc-950 text-zinc-300 ring-zinc-700"}`}
                    >
                      {choice}
                    </button>
                  ))}
                </div>
              </fieldset>

              {mode === "offline" && (
                <>
                  <div className="mt-5">
                    <LocalSeatSetup
                      totalOptions={[2, 3, 4]}
                      totalPlayers={playerCount}
                      humanPlayers={humanPlayerCount}
                      onTotalPlayersChange={setPlayerCount}
                      onHumanPlayersChange={setHumanPlayerCount}
                      computerDescription="Choose how many people will pass this device around. Remaining seats are computers."
                    />
                  </div>

                  <GeneratedPlayerAvatars
                    count={humanPlayerCount}
                    identities={humanPlayerIdentities}
                    onChange={setHumanPlayerIdentities}
                  />
                  <AiOpponentSetup
                    configurations={computerPlayers}
                    onChange={setAiPlayers}
                  />
                </>
              )}

              {mode === "online" && (
                <fieldset className="mt-5">
                  <legend className="text-sm font-semibold text-zinc-300">
                    Players
                  </legend>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {[2, 3, 4].map((count) => (
                      <button
                        key={count}
                        type="button"
                        onClick={() => setPlayerCount(count)}
                        aria-pressed={playerCount === count}
                        className={`rounded-xl py-2.5 text-sm font-bold ring-1 ${playerCount === count ? "bg-violet-600 text-white ring-violet-400" : "bg-zinc-950 text-zinc-300 ring-zinc-700"}`}
                      >
                        {count}
                      </button>
                    ))}
                  </div>
                </fieldset>
              )}

              <label className="mt-5 block text-sm font-semibold text-zinc-300">
                Starting capital
                <input
                  type="number"
                  min={INVESTMENT_DYNASTY_RULES.defaultStartingCapital}
                  step={1_000}
                  value={startingCapital}
                  onChange={(event) =>
                    setStartingCapital(
                      Math.max(
                        10_000,
                        Math.round(Number(event.target.value) || 10_000),
                      ),
                    )
                  }
                  className="mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-3 text-base font-bold text-zinc-100"
                />
              </label>

              {startingCapital > 10_000 && (
                <p className="mt-2 text-xs leading-5 text-amber-300">
                  Each online player must commit{" "}
                  {money(startingCapital - 10_000)} from their retained
                  bankroll.
                </p>
              )}

              <label className="mt-5 flex items-center justify-between gap-4 rounded-xl bg-zinc-950/80 p-3 ring-1 ring-zinc-700">
                <span>
                  <span className="block text-sm font-bold text-zinc-200">
                    Guided prompts
                  </span>
                  <span className="mt-0.5 block text-xs leading-5 text-zinc-500">
                    Show a first-game walkthrough and helpful play tips.
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={guidedPromptsEnabled}
                  onChange={(event) => setGuidedPrompts(event.target.checked)}
                  className="size-5 accent-violet-500"
                />
              </label>

              <button
                type="button"
                onClick={() => createSetup()}
                className="mt-5 w-full rounded-xl bg-violet-600 px-4 py-3 font-bold text-white shadow-lg transition hover:bg-violet-500"
              >
                {mode === "offline"
                  ? "Create offline setup"
                  : "Preview online setup"}
              </button>

              {mode === "offline" && !saveReady && (
                <p className="mt-3 text-center text-xs text-zinc-500">
                  Checking for a saved game…
                </p>
              )}
              {mode === "offline" && saveReady && savedGame && !saveError && (
                <button
                  type="button"
                  onClick={resumeOfflineGame}
                  className="mt-3 w-full rounded-xl bg-zinc-800 px-4 py-3 font-bold text-zinc-100 ring-1 ring-zinc-600 transition hover:bg-zinc-700"
                >
                  {savedGame.gameResult
                    ? "View last result"
                    : `Resume turn ${savedGame.turnNumber}`}
                </button>
              )}

              {saveError && (
                <p className="mt-3 text-xs font-semibold text-rose-300">
                  {saveError}
                </p>
              )}
              {gameError && (
                <p className="mt-3 text-xs font-semibold text-rose-300">
                  {gameError}
                </p>
              )}

              {mode === "online" && (
                <p className="mt-3 text-xs leading-5 text-zinc-500">
                  Invitations and server-backed turns are the next
                  implementation stage. This preview does not send invitations
                  yet.
                </p>
              )}

              <details className="mt-4 rounded-xl bg-zinc-950/70 ring-1 ring-zinc-700">
                <summary className="cursor-pointer select-none px-4 py-3 font-bold text-zinc-200">
                  Rules and how to play
                </summary>
                <div className="border-t border-zinc-800 p-4">
                  <InvestmentDynastyRulesReference />
                </div>
              </details>
            </div>

            <InvestmentDynastyBoard
              board={{}}
              dynasties={[]}
              playableCoordinates={[]}
              canPlay={false}
              onSelect={() => undefined}
            />
          </section>
        </>
      ) : (
        <section className="space-y-3">
          <div className="rounded-2xl border border-violet-700/50 bg-gradient-to-r from-violet-950/45 to-zinc-900 p-3 shadow-lg">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-violet-300">
                  Turn {setup.turnNumber} · {currentPlayer?.name}
                </p>
                <h1 className="text-lg font-black text-zinc-100">
                  <TinestyGameName prefix="Investment" />
                </h1>
                {currentPlayer?.kind === "computer" && (
                  <AiOpponentBadge
                    opponentId={currentPlayer.aiOpponentId}
                    difficulty={currentPlayer.aiDifficulty}
                    className="mt-1"
                  />
                )}
              </div>
              <div className="text-right">
                <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                  Bank
                </p>
                <p className="text-xl font-black text-emerald-300">
                  {money(currentPlayer?.bank ?? 0)}
                </p>
              </div>
            </div>

            <p className="mt-1 text-xs text-zinc-400">
              {currentPlayer?.kind === "human"
                ? "Tap any amber-highlighted coordinate on the board."
                : currentPlayer?.kind === "computer"
                  ? setup.pendingPurchase?.playerId === currentPlayer.id
                    ? `${currentPlayer.name} is buying shares…`
                    : `${currentPlayer.name} is taking a turn…`
                  : `Waiting for ${currentPlayer?.name}.`}
            </p>
            {gameError && (
              <p className="mt-2 text-xs font-semibold text-rose-300">
                {gameError}
              </p>
            )}
            {canChooseToEndGame && (
              <button
                type="button"
                onClick={() => setShowEndGameConfirmation(true)}
                className="mt-3 rounded-lg bg-amber-400 px-3 py-2 text-xs font-black text-zinc-950 shadow-sm"
              >
                End game and calculate results
              </button>
            )}
          </div>

          {computerInteractionPlayer &&
            !setup.gameResult &&
            !(setup.mergerResult && !setup.pendingMerger) && (
              <AiTurnPanel
                className="!rounded-2xl !p-4"
                playerName={computerInteractionPlayer.name}
                opponentId={computerInteractionPlayer.aiOpponentId}
                difficulty={computerInteractionPlayer.aiDifficulty}
                description="The computer uses the same visible board, cash, shares, and legal actions."
                onPlayNow={advanceComputer}
              />
            )}

          <InvestmentDynastyBoard
            board={setup.board}
            dynasties={setup.dynasties}
            playableCoordinates={playableCoordinates}
            exchangeableCoordinates={
              setup.exchangedThisTurn ? [] : unplayableHandCoordinates
            }
            canPlay={canPlay}
            onSelect={playSelectedTile}
            onInspectDynasty={setInspectedDynastyId}
            compact
          />

          {guidedPromptsEnabled && canPlay && (
            <p className="rounded-xl bg-violet-950/55 px-3 py-2 text-xs leading-5 text-violet-200 ring-1 ring-violet-700/60">
              <strong>Guided tip:</strong> Amber coordinates are the tiles in{" "}
              {activeHumanPlayer?.name}&apos;s hand. Tap one to add that space
              to the board—or remove it if it is already occupied.
            </p>
          )}

          {canPlay && unplayableHandCoordinates.length > 0 && (
            <p className="rounded-xl bg-rose-950/40 px-3 py-2 text-xs text-rose-200 ring-1 ring-rose-800/60">
              {setup.exchangedThisTurn
                ? "Some tiles cannot be played, and this turn's exchange has already been used."
                : "Red-highlighted tiles cannot be played. Tap one to exchange it."}
            </p>
          )}

          <CollapsiblePanel title="Game details">
            <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <div>
                <dt className="text-xs uppercase tracking-wide text-zinc-500">
                  Mode
                </dt>
                <dd className="mt-1 font-bold capitalize text-zinc-200">
                  {setup.mode}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-zinc-500">
                  Players
                </dt>
                <dd className="mt-1 font-bold text-zinc-200">
                  {setup.players.length}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-zinc-500">
                  Starting bank
                </dt>
                <dd className="mt-1 font-bold text-zinc-200">
                  {money(setup.startingCapital)}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-zinc-500">
                  First turn
                </dt>
                <dd className="mt-1 font-bold text-zinc-200">
                  {firstPlayer?.name}
                </dd>
              </div>
            </dl>

            <h2 className="mt-5 text-xs font-bold uppercase tracking-wide text-zinc-500">
              Turn order
            </h2>
            <ol className="mt-2 grid gap-2 sm:grid-cols-2">
              {setup.turnOrder.map((playerId, index) => {
                const player = setup.players.find(
                  (candidate) => candidate.id === playerId,
                )!;
                return (
                  <li
                    key={player.id}
                    className="rounded-xl bg-zinc-950/80 ring-1 ring-zinc-800"
                  >
                    <button
                      type="button"
                      onClick={() => setInspectedPlayerId(player.id)}
                      className="flex w-full items-center justify-between p-3 text-left"
                      aria-label={`View ${player.name}'s bank, tiles, and shares`}
                    >
                      <span className="flex min-w-0 items-center gap-2 text-sm font-bold text-zinc-200 underline decoration-zinc-600 underline-offset-4">
                        <TinestyPlayerAvatar
                          playerName={player.name}
                          opponentId={player.aiOpponentId}
                          avatarId={player.avatarId}
                          avatarBackground={player.avatarBackground}
                          className="size-10"
                        />
                        <span className="truncate">
                          {index + 1}. {player.name}
                        </span>
                      </span>
                      {player.kind === "computer" ? (
                        <AiOpponentBadge
                          opponentId={player.aiOpponentId}
                          difficulty={player.aiDifficulty}
                        />
                      ) : (
                        <span className="text-xs capitalize text-zinc-500">
                          {player.kind}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ol>

            <h2 className="mt-5 text-xs font-bold uppercase tracking-wide text-zinc-500">
              Dynasty slots
            </h2>
            {setup.dynasties.length === 0 ? (
              <p className="mt-2 text-sm text-zinc-500">
                No dynasties have been formed.
              </p>
            ) : (
              <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                {setup.dynasties.map((dynasty) => (
                  <li key={dynasty.id}>
                    <details className="rounded-xl bg-zinc-950/80 ring-1 ring-zinc-800">
                      <summary className="cursor-pointer select-none p-3">
                        <span className="flex items-center gap-2">
                          <span
                            className={`size-3 rounded-full ${DYNASTY_COLOR_BUTTONS[dynasty.color].split(" ")[0]}`}
                          />
                          <span className="font-bold text-zinc-200">
                            {dynasty.name}
                          </span>
                        </span>
                        <span className="mt-1 block text-xs text-zinc-500">
                          {dynasty.active
                            ? `${dynasty.tiles.length} tiles · ${money(dynastySharePrice(dynasty.baseSharePrice, dynasty.tiles.length))} per share · ${dynasty.availableShares} shares remaining`
                            : `Dissolved · base ${money(dynasty.baseSharePrice)} · ${dynasty.availableShares} shares remaining · slot retained`}
                        </span>
                      </summary>
                      <div className="border-t border-zinc-800 px-3 pb-3">
                        <DynastyShareDistribution
                          dynasty={dynasty}
                          players={setup.players}
                        />
                      </div>
                    </details>
                  </li>
                ))}
              </ul>
            )}

            {setup.mode === "online" && (
              <p className="mt-3 text-xs leading-5 text-zinc-500">
                This is a local preview. Invitations and server-backed turns are
                not active yet.
              </p>
            )}

            <label className="mt-5 flex items-center justify-between gap-4 rounded-xl bg-zinc-950/80 p-3 ring-1 ring-zinc-700">
              <span>
                <span className="block text-sm font-bold text-zinc-200">
                  Guided prompts
                </span>
                <span className="mt-0.5 block text-xs text-zinc-500">
                  Show beginner explanations during play.
                </span>
              </span>
              <input
                type="checkbox"
                checked={guidedPromptsEnabled}
                onChange={(event) => setGuidedPrompts(event.target.checked)}
                className="size-5 accent-violet-500"
              />
            </label>

            <LocalGameLeaveButton
              onLeave={startOver}
              saveError={saveError}
              className="mt-5 rounded-xl bg-zinc-800 px-4 py-2.5 text-sm font-bold text-zinc-100 ring-1 ring-zinc-600"
            />
            {saveError && (
              <p className="mt-3 rounded-xl bg-rose-950/60 px-4 py-3 text-sm text-rose-200 ring-1 ring-rose-800">
                {saveError}
              </p>
            )}
          </CollapsiblePanel>

          <CollapsiblePanel title="Rules and how to play">
            <InvestmentDynastyRulesReference />
          </CollapsiblePanel>

          <CollapsiblePanel
            title={
              <>
                Turn history{" "}
                <span className="ml-1 text-xs font-semibold text-zinc-500">
                  ({setup.turnHistory.length})
                </span>
              </>
            }
          >
            {setup.turnHistory.length === 0 ? (
              <p className="text-sm text-zinc-500">
                No tiles have been played yet.
              </p>
            ) : (
              <ol className="space-y-1 text-sm text-zinc-300">
                {[...setup.turnHistory].reverse().map((turn) => {
                  const player = setup.players.find(
                    (candidate) => candidate.id === turn.playerId,
                  );
                  const purchases = Object.entries(turn.purchases ?? {});
                  return (
                    <li
                      key={`${turn.turnNumber}-${turn.playerId}`}
                      className="rounded-lg bg-zinc-950/60 px-3 py-2"
                    >
                      <span>
                        {turn.turnNumber}. {player?.name} {turn.action}{" "}
                        {turn.coordinate}
                      </span>
                      {purchases.length > 0 && (
                        <span className="mt-1 block text-xs text-emerald-300">
                          Bought{" "}
                          {purchases
                            .map(([dynastyId, count]) => {
                              const dynasty = setup.dynasties.find(
                                (candidate) => candidate.id === dynastyId,
                              );
                              return `${count} ${dynasty?.name ?? "dynasty"} ${count === 1 ? "share" : "shares"}`;
                            })
                            .join(" · ")}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ol>
            )}
          </CollapsiblePanel>

          {showEndGameConfirmation && canChooseToEndGame && (
            <div className="fixed inset-0 z-[70] grid place-items-center bg-zinc-950/85 p-4 backdrop-blur-sm">
              <section className="w-full max-w-sm rounded-3xl border border-amber-400/60 bg-zinc-900 p-5 shadow-2xl">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-300">
                  Game may end
                </p>
                <h2 className="mt-1 text-2xl font-black text-white">
                  Settle the dynasties?
                </h2>
                <p className="mt-2 text-sm leading-6 text-zinc-300">
                  Every active dynasty is safe, and no new dynasty can be formed
                  without first removing a dynasty tile. You may calculate the
                  final results now or continue playing.
                </p>
                <div className="mt-5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setShowEndGameConfirmation(false)}
                    className="rounded-xl bg-zinc-800 px-4 py-3 font-bold text-zinc-100 ring-1 ring-zinc-600"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={finishGame}
                    className="rounded-xl bg-amber-400 px-4 py-3 font-black text-zinc-950"
                  >
                    End game
                  </button>
                </div>
                {gameError && (
                  <p className="mt-3 text-xs font-semibold text-rose-300">
                    {gameError}
                  </p>
                )}
              </section>
            </div>
          )}

          {setup.gameResult && showGameOverCelebration && (
            <div className="fixed inset-0 z-[90] grid place-items-center overflow-hidden bg-zinc-950/85 p-4 backdrop-blur-md">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
              >
                <span className="absolute left-[8%] top-[12%] text-4xl animate-bounce">
                  🎉
                </span>
                <span className="absolute right-[10%] top-[18%] text-3xl animate-pulse">
                  ✨
                </span>
                <span className="absolute bottom-[18%] left-[14%] text-3xl animate-pulse">
                  ✨
                </span>
                <span className="absolute bottom-[12%] right-[8%] text-4xl animate-bounce">
                  🎊
                </span>
                <span className="absolute left-1/2 top-[8%] -translate-x-1/2 text-3xl animate-pulse">
                  🏆
                </span>
              </div>
              <section className="relative w-full max-w-sm overflow-hidden rounded-3xl border border-amber-300/70 bg-gradient-to-br from-violet-950 via-zinc-900 to-emerald-950 p-7 text-center shadow-[0_0_60px_rgba(251,191,36,0.25)]">
                <div
                  aria-hidden="true"
                  className="mx-auto grid size-20 place-items-center rounded-full bg-amber-300/15 text-5xl ring-2 ring-amber-300/60 animate-pulse"
                >
                  🏆
                </div>
                <p className="mt-5 text-xs font-black uppercase tracking-[0.35em] text-amber-300">
                  Game over
                </p>
                <h2 className="mt-2 text-4xl font-black text-white">
                  Great job!
                </h2>
                <p className="mt-3 text-lg font-semibold text-emerald-200">
                  Thanks for playing.
                </p>
                <button
                  type="button"
                  onClick={() => setShowGameOverCelebration(false)}
                  className="mt-7 w-full rounded-xl bg-amber-300 px-4 py-3 font-black text-zinc-950 shadow-lg transition hover:bg-amber-200"
                >
                  View final results
                </button>
              </section>
            </div>
          )}

          {setup.gameResult && !showGameOverCelebration && (
            <div className="fixed inset-0 z-[80] overflow-y-auto bg-zinc-950/90 p-4 backdrop-blur-sm">
              <LocalGameResultPanel
                eyebrow="Final results"
                headline={
                  setup.gameResult.outcome === "no-winner"
                    ? "No player wins this game"
                    : setup.gameResult.outcome === "draw"
                      ? "The game is a draw"
                      : `${setup.players.find((player) => player.id === setup.gameResult!.winnerIds[0])?.name ?? "The winner"} wins!`
                }
                tone="emerald"
                actions={
                  <LocalGameResultActions
                    onRematch={() => createSetup(true)}
                    onChangeSetup={startOver}
                  />
                }
              >
                <ol className="mt-5 space-y-2">
                  {[...setup.gameResult.players]
                    .sort((left, right) => right.finalBank - left.finalBank)
                    .map((result, index) => {
                      const player = setup.players.find(
                        (candidate) => candidate.id === result.playerId,
                      );
                      return (
                        <li
                          key={result.playerId}
                          className="rounded-2xl bg-zinc-950 p-4 ring-1 ring-zinc-700"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <span className="font-black text-white">
                              {index + 1}. {player?.name ?? "Player"}
                            </span>
                            <span
                              className={`text-lg font-black ${result.eligibleToWin ? "text-emerald-300" : "text-rose-300"}`}
                            >
                              {money(result.finalBank)}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-zinc-400">
                            Bank before settlement{" "}
                            {money(
                              result.finalBank -
                                result.bonusPayout -
                                result.sharePayout,
                            )}{" "}
                            · Bonuses +{money(result.bonusPayout)} · Shares +
                            {money(result.sharePayout)}
                          </p>
                          {!result.eligibleToWin && (
                            <p className="mt-1 text-xs font-bold text-rose-300">
                              In debt — not eligible to win
                            </p>
                          )}
                        </li>
                      );
                    })}
                </ol>

                <h3 className="mt-6 text-xs font-bold uppercase tracking-wide text-zinc-500">
                  Dynasty settlements
                </h3>
                <div className="mt-2 space-y-2">
                  {setup.gameResult.settlements.map((settlement) => {
                    const dynasty = setup.dynasties.find(
                      (candidate) => candidate.id === settlement.dynastyId,
                    );
                    return (
                      <article
                        key={settlement.dynastyId}
                        className="rounded-xl bg-zinc-950 p-3 ring-1 ring-zinc-800"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span className="flex min-w-0 items-center gap-2 font-bold text-zinc-200">
                            {dynasty && (
                              <span
                                className={`size-3 shrink-0 rounded-full ${DYNASTY_COLOR_BUTTONS[dynasty.color].split(" ")[0]}`}
                              />
                            )}
                            <span className="truncate">
                              {dynasty?.name ?? "Dynasty"}
                            </span>
                          </span>
                          <span className="shrink-0 font-black text-amber-300">
                            {money(settlement.sharePrice)} / share
                          </span>
                        </div>
                        {settlement.awards.length > 0 ? (
                          <ul className="mt-2 space-y-1 text-xs text-zinc-400">
                            {settlement.awards.map((award) => (
                              <li
                                key={`${settlement.dynastyId}-${award.playerId}-${award.role}`}
                              >
                                {setup.players.find(
                                  (player) => player.id === award.playerId,
                                )?.name ?? "Player"}
                                : {mergerRoleLabel(award.role)} +
                                {money(award.amount)}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="mt-2 text-xs text-zinc-500">
                            No shareholder bonuses.
                          </p>
                        )}
                      </article>
                    );
                  })}
                </div>
              </LocalGameResultPanel>
            </div>
          )}

          {setup.pendingFounding &&
            setup.players.find(
              (player) => player.id === setup.pendingFounding?.founderId,
            )?.kind === "human" &&
            !requiresHandoff && (
              <div className="fixed inset-0 z-50 grid place-items-center bg-zinc-950/80 p-4 backdrop-blur-sm">
                <section className="w-full max-w-sm rounded-3xl border border-violet-500/50 bg-zinc-900 p-5 shadow-2xl">
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-violet-300">
                    New dynasty
                  </p>
                  <h2 className="mt-1 text-2xl font-black text-white">
                    Choose a dynasty slot
                  </h2>
                  <p className="mt-2 text-sm text-zinc-400">
                    Restart a dissolved dynasty or create a new one in an unused
                    slot.
                  </p>

                  <div className="mt-4 grid gap-2">
                    {canCreateNewDynasty && (
                      <button
                        type="button"
                        onClick={() => setFoundingDynastyId(null)}
                        className={`rounded-xl p-3 text-left ring-1 ${effectiveFoundingDynastyId == null ? "bg-violet-600 text-white ring-violet-300" : "bg-zinc-950 text-zinc-200 ring-zinc-700"}`}
                      >
                        <span className="block font-black">
                          Create {setup.pendingFounding.suggestedName}
                        </span>
                        <span className="text-xs opacity-75">
                          Choose a new color and base value
                        </span>
                      </button>
                    )}
                    {dissolvedDynasties.map((dynasty) => (
                      <button
                        key={dynasty.id}
                        type="button"
                        onClick={() => setFoundingDynastyId(dynasty.id)}
                        className={`rounded-xl p-3 text-left ring-1 ${effectiveFoundingDynastyId === dynasty.id ? "bg-violet-600 text-white ring-violet-300" : "bg-zinc-950 text-zinc-200 ring-zinc-700"}`}
                      >
                        <span className="block font-black">
                          Restart {dynasty.name}
                        </span>
                        <span className="text-xs opacity-75">
                          {money(dynasty.baseSharePrice)} base ·{" "}
                          {dynasty.availableShares} shares available
                        </span>
                      </button>
                    ))}
                  </div>

                  {effectiveFoundingDynastyId == null && (
                    <>
                      <div className="mt-5 grid grid-cols-6 gap-2">
                        {INVESTMENT_DYNASTY_COLORS.map((color) => {
                          const used = setup.dynasties.some(
                            (dynasty) => dynasty.color === color,
                          );
                          return (
                            <button
                              key={color}
                              type="button"
                              aria-label={`${color} dynasty color`}
                              disabled={used}
                              onClick={() => setFoundingColor(color)}
                              className={`aspect-square rounded-full ring-2 transition disabled:opacity-20 ${DYNASTY_COLOR_BUTTONS[color]} ${effectiveFoundingColor === color ? "scale-110 ring-4" : ""}`}
                            />
                          );
                        })}
                      </div>

                      <div className="mt-5 grid grid-cols-3 gap-2">
                        {([200, 300, 400] as const).map((price) => (
                          <button
                            key={price}
                            type="button"
                            onClick={() => setFoundingPrice(price)}
                            className={`rounded-xl py-3 font-black ring-1 ${foundingPrice === price ? "bg-amber-400 text-zinc-950 ring-amber-200" : "bg-zinc-950 text-zinc-200 ring-zinc-700"}`}
                          >
                            ${price}
                          </button>
                        ))}
                      </div>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={confirmFounding}
                    className="mt-5 w-full rounded-xl bg-violet-600 px-4 py-3 font-black text-white hover:bg-violet-500"
                  >
                    {effectiveFoundingDynastyId
                      ? "Restart dynasty"
                      : "Found dynasty"}
                  </button>
                  {gameError && (
                    <p className="mt-3 text-xs font-semibold text-rose-300">
                      {gameError}
                    </p>
                  )}
                </section>
              </div>
            )}

          {setup.pendingSplit &&
            setup.players.find(
              (player) => player.id === setup.pendingSplit?.initiatorId,
            )?.kind === "human" &&
            !requiresHandoff && (
              <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-zinc-950/80 p-4 backdrop-blur-sm">
                <section className="w-full max-w-sm rounded-3xl border border-cyan-500/50 bg-zinc-900 p-5 shadow-2xl">
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-cyan-300">
                    Dynasty split
                  </p>
                  {!setup.pendingSplit.retainedCoordinates ? (
                    <>
                      <h2 className="mt-1 text-xl font-black text-white">
                        Which section keeps the original dynasty?
                      </h2>
                      <p className="mt-2 text-sm text-zinc-400">
                        The tied sections are the same size. Choose the one that
                        keeps the original name, color, shares, and base value.
                      </p>
                      <div className="mt-4 grid gap-2">
                        {setup.pendingSplit.originalCandidates.map(
                          (component) => (
                            <button
                              key={component.join("-")}
                              type="button"
                              onClick={() => chooseSplitRetained(component[0]!)}
                              className="rounded-xl bg-zinc-950 p-3 text-left ring-1 ring-zinc-700"
                            >
                              <span className="block font-black text-white">
                                Keep {component.join(", ")}
                              </span>
                              <span className="text-xs text-zinc-500">
                                {component.length} connected tiles
                              </span>
                            </button>
                          ),
                        )}
                      </div>
                    </>
                  ) : (
                    <>
                      <h2 className="mt-1 text-xl font-black text-white">
                        Assign{" "}
                        {setup.pendingSplit.remainingComponents[0]?.join(", ")}
                      </h2>
                      <p className="mt-2 text-sm text-zinc-400">
                        Restart a dissolved dynasty or create a new dynasty in
                        an unused slot.
                      </p>
                      <div className="mt-4 grid gap-2">
                        {canCreateNewDynasty && (
                          <button
                            type="button"
                            onClick={() => setFoundingDynastyId(null)}
                            className={`rounded-xl p-3 text-left ring-1 ${effectiveFoundingDynastyId == null ? "bg-cyan-700 text-white ring-cyan-300" : "bg-zinc-950 text-zinc-200 ring-zinc-700"}`}
                          >
                            <span className="block font-black">
                              Create {setup.pendingSplit.suggestedNames[0]}
                            </span>
                            <span className="text-xs opacity-75">
                              Choose a new color and base value
                            </span>
                          </button>
                        )}
                        {dissolvedDynasties.map((dynasty) => (
                          <button
                            key={dynasty.id}
                            type="button"
                            onClick={() => setFoundingDynastyId(dynasty.id)}
                            className={`rounded-xl p-3 text-left ring-1 ${effectiveFoundingDynastyId === dynasty.id ? "bg-cyan-700 text-white ring-cyan-300" : "bg-zinc-950 text-zinc-200 ring-zinc-700"}`}
                          >
                            <span className="block font-black">
                              Restart {dynasty.name}
                            </span>
                            <span className="text-xs opacity-75">
                              {money(dynasty.baseSharePrice)} base ·{" "}
                              {dynasty.availableShares} shares available
                            </span>
                          </button>
                        ))}
                      </div>
                      {effectiveFoundingDynastyId == null && (
                        <>
                          <div className="mt-5 grid grid-cols-6 gap-2">
                            {INVESTMENT_DYNASTY_COLORS.map((color) => {
                              const used = setup.dynasties.some(
                                (dynasty) => dynasty.color === color,
                              );
                              return (
                                <button
                                  key={color}
                                  type="button"
                                  aria-label={`${color} dynasty color`}
                                  disabled={used}
                                  onClick={() => setFoundingColor(color)}
                                  className={`aspect-square rounded-full ring-2 transition disabled:opacity-20 ${DYNASTY_COLOR_BUTTONS[color]} ${effectiveFoundingColor === color ? "scale-110 ring-4" : ""}`}
                                />
                              );
                            })}
                          </div>
                          <div className="mt-5 grid grid-cols-3 gap-2">
                            {([200, 300, 400] as const).map((price) => (
                              <button
                                key={price}
                                type="button"
                                onClick={() => setFoundingPrice(price)}
                                className={`rounded-xl py-3 font-black ring-1 ${foundingPrice === price ? "bg-amber-400 text-zinc-950 ring-amber-200" : "bg-zinc-950 text-zinc-200 ring-zinc-700"}`}
                              >
                                ${price}
                              </button>
                            ))}
                          </div>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={confirmSplitDynasty}
                        className="mt-5 w-full rounded-xl bg-cyan-700 px-4 py-3 font-black text-white hover:bg-cyan-600"
                      >
                        {effectiveFoundingDynastyId
                          ? "Restart dynasty"
                          : "Create dynasty"}
                      </button>
                    </>
                  )}
                  {gameError && (
                    <p className="mt-3 text-xs font-semibold text-rose-300">
                      {gameError}
                    </p>
                  )}
                </section>
              </div>
            )}

          {setup.pendingMerger &&
            mergerDecisionPlayer?.kind === "human" &&
            !requiresHandoff && (
              <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-zinc-950/80 p-4 backdrop-blur-sm">
                <section className="w-full max-w-sm rounded-3xl border border-amber-500/50 bg-zinc-900 p-5 shadow-2xl">
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-300">
                    Dynasty merger
                  </p>
                  {!setup.pendingMerger.survivorId ? (
                    <>
                      <h2 className="mt-1 text-xl font-black text-white">
                        Choose the surviving dynasty
                      </h2>
                      <p className="mt-2 text-sm text-zinc-400">
                        These dynasties are tied in size. The others will be
                        absorbed.
                      </p>
                      <div className="mt-4 grid gap-2">
                        {setup.pendingMerger.survivorCandidates.map(
                          (dynastyId) => {
                            const dynasty = setup.dynasties.find(
                              (candidate) => candidate.id === dynastyId,
                            )!;
                            return (
                              <button
                                key={dynasty.id}
                                type="button"
                                onClick={() => chooseMergerSurvivor(dynasty.id)}
                                className="rounded-xl bg-zinc-950 p-3 text-left ring-1 ring-zinc-700"
                              >
                                <span className="font-black text-white">
                                  {dynasty.name}
                                </span>
                                <span className="ml-2 text-xs text-zinc-400">
                                  {dynasty.tiles.length} tiles
                                </span>
                              </button>
                            );
                          },
                        )}
                      </div>
                    </>
                  ) : !setup.pendingMerger.currentAbsorbedId ? (
                    <>
                      <h2 className="mt-1 text-xl font-black text-white">
                        Choose the next dynasty to absorb
                      </h2>
                      <p className="mt-2 text-sm text-zinc-400">
                        Bonuses and shareholder decisions will be completed
                        before the next dynasty is processed.
                      </p>
                      <div className="mt-4 grid gap-2">
                        {setup.pendingMerger.remainingAbsorbedIds.map(
                          (dynastyId) => {
                            const dynasty = setup.dynasties.find(
                              (candidate) => candidate.id === dynastyId,
                            )!;
                            return (
                              <button
                                key={dynasty.id}
                                type="button"
                                onClick={() => chooseMergerNext(dynasty.id)}
                                className="rounded-xl bg-zinc-950 p-3 text-left ring-1 ring-zinc-700"
                              >
                                <span className="font-black text-white">
                                  {dynasty.name}
                                </span>
                                <span className="ml-2 text-xs text-zinc-400">
                                  {dynasty.tiles.length} tiles ·{" "}
                                  {money(
                                    dynastySharePrice(
                                      dynasty.baseSharePrice,
                                      dynasty.tiles.length,
                                    ),
                                  )}{" "}
                                  per share
                                </span>
                              </button>
                            );
                          },
                        )}
                      </div>
                    </>
                  ) : mergerAbsorbed && mergerSurvivor ? (
                    <>
                      <h2 className="mt-1 text-xl font-black text-white">
                        Allocate your {mergerAbsorbed.name} shares
                      </h2>
                      <p className="mt-2 text-sm text-zinc-400">
                        You own {mergerOwnedShares}. Sell at{" "}
                        {money(
                          dynastySharePrice(
                            mergerAbsorbed.baseSharePrice,
                            mergerAbsorbed.tiles.length,
                          ),
                        )}{" "}
                        each, keep them for a restart, or exchange two for one{" "}
                        {mergerSurvivor.name} share.
                      </p>
                      <div className="mt-4 rounded-xl bg-zinc-950/80 p-3 ring-1 ring-zinc-700">
                        <p className="text-sm font-bold text-amber-200">
                          {mergerUnallocatedShares}{" "}
                          {mergerUnallocatedShares === 1 ? "share" : "shares"}{" "}
                          left to allocate
                        </p>
                        <p className="mt-1 text-xs leading-5 text-zinc-400">
                          {mergerSurvivor.availableShares} {mergerSurvivor.name}{" "}
                          shares are available. You can make up to{" "}
                          {maximumMergerExchanges} two-for-one{" "}
                          {maximumMergerExchanges === 1
                            ? "exchange"
                            : "exchanges"}
                          .
                        </p>
                      </div>

                      <div className="mt-4 space-y-2">
                        {(
                          [
                            {
                              field: "keep",
                              label: "Keep",
                              note: "Held in case this dynasty restarts",
                              cost: 1,
                            },
                            {
                              field: "sell",
                              label: "Sell",
                              note: `${money(dynastySharePrice(mergerAbsorbed.baseSharePrice, mergerAbsorbed.tiles.length))} added to your bank each`,
                              cost: 1,
                            },
                            {
                              field: "exchange",
                              label: "Exchange",
                              note: `Receive 1 ${mergerSurvivor.name} share for every 2 used`,
                              cost: 2,
                            },
                          ] as const
                        ).map(({ field, label, note, cost }) => (
                          <div
                            key={field}
                            className="flex items-center justify-between gap-3 rounded-xl bg-zinc-950 p-3 ring-1 ring-zinc-800"
                          >
                            <span className="min-w-0">
                              <span className="block text-sm font-black text-white">
                                {label}
                              </span>
                              <span className="block text-xs leading-4 text-zinc-500">
                                {note}
                              </span>
                            </span>
                            <span className="flex shrink-0 items-center gap-2">
                              <button
                                type="button"
                                aria-label={`Remove one from ${label.toLowerCase()}`}
                                disabled={activeMergerAllocation[field] === 0}
                                onClick={() =>
                                  adjustMergerAllocation(field, -1)
                                }
                                className="grid size-10 place-items-center rounded-lg bg-zinc-800 text-xl font-black text-white disabled:opacity-30"
                              >
                                −
                              </button>
                              <span className="w-7 text-center text-lg font-black text-white">
                                {activeMergerAllocation[field]}
                              </span>
                              <button
                                type="button"
                                aria-label={`Add one to ${label.toLowerCase()}`}
                                disabled={
                                  mergerUnallocatedShares < cost ||
                                  (field === "exchange" &&
                                    activeMergerAllocation.exchange >=
                                      maximumMergerExchanges)
                                }
                                onClick={() => adjustMergerAllocation(field, 1)}
                                className="grid size-10 place-items-center rounded-lg bg-amber-500 text-xl font-black text-zinc-950 disabled:opacity-30"
                              >
                                +
                              </button>
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="mt-3 grid grid-cols-3 gap-2 text-xs font-bold">
                        <button
                          type="button"
                          onClick={() =>
                            setMergerAllocation({
                              key: mergerAllocationKey,
                              keep: mergerOwnedShares,
                              sell: 0,
                              exchange: 0,
                            })
                          }
                          className="rounded-lg bg-zinc-800 px-2 py-2 text-zinc-200"
                        >
                          Keep all
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setMergerAllocation({
                              key: mergerAllocationKey,
                              keep: 0,
                              sell: mergerOwnedShares,
                              exchange: 0,
                            })
                          }
                          className="rounded-lg bg-zinc-800 px-2 py-2 text-zinc-200"
                        >
                          Sell all
                        </button>
                        <button
                          type="button"
                          disabled={maximumMergerExchanges === 0}
                          onClick={() =>
                            setMergerAllocation({
                              key: mergerAllocationKey,
                              keep:
                                mergerOwnedShares - maximumMergerExchanges * 2,
                              sell: 0,
                              exchange: maximumMergerExchanges,
                            })
                          }
                          className="rounded-lg bg-zinc-800 px-2 py-2 text-zinc-200 disabled:opacity-30"
                        >
                          Exchange max
                        </button>
                      </div>

                      <p
                        className={`mt-3 text-xs font-semibold ${mergerAllocatedShares === mergerOwnedShares ? "text-emerald-300" : "text-amber-300"}`}
                      >
                        Allocated {mergerAllocatedShares} of {mergerOwnedShares}{" "}
                        absorbed shares
                      </p>
                      <button
                        type="button"
                        onClick={confirmMergerShares}
                        disabled={mergerAllocatedShares !== mergerOwnedShares}
                        className="mt-4 w-full rounded-xl bg-amber-500 px-4 py-3 font-black text-zinc-950 disabled:opacity-40"
                      >
                        Confirm share decision
                      </button>
                    </>
                  ) : null}
                  {gameError && (
                    <p className="mt-3 text-xs font-semibold text-rose-300">
                      {gameError}
                    </p>
                  )}
                </section>
              </div>
            )}

          {setup.mergerResult && !setup.pendingMerger && (
            <div className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-zinc-950/85 p-4 backdrop-blur-sm">
              <section className="my-auto w-full max-w-md rounded-3xl border border-emerald-500/50 bg-zinc-900 p-5 shadow-2xl">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-300">
                  Merger complete
                </p>
                <h2 className="mt-1 text-2xl font-black text-white">
                  {setup.dynasties.find(
                    (dynasty) => dynasty.id === setup.mergerResult!.survivorId,
                  )?.name ?? "The surviving dynasty"}{" "}
                  remains
                </h2>
                <p className="mt-2 text-sm text-zinc-400">
                  Review the shareholder awards and share decisions before
                  continuing.
                </p>

                <div className="mt-4 max-h-[60dvh] space-y-3 overflow-y-auto pr-1">
                  {setup.mergerResult.absorbed.map((result) => {
                    const absorbed = setup.dynasties.find(
                      (dynasty) => dynasty.id === result.dynastyId,
                    );
                    const survivor = setup.dynasties.find(
                      (dynasty) =>
                        dynasty.id === setup.mergerResult!.survivorId,
                    );
                    return (
                      <article
                        key={result.dynastyId}
                        className="rounded-2xl bg-zinc-950 p-4 ring-1 ring-zinc-700"
                      >
                        <h3 className="font-black text-white">
                          {absorbed?.name ?? "Absorbed dynasty"} merged into{" "}
                          {survivor?.name ?? "the survivor"}
                        </h3>
                        <p className="mt-1 text-xs text-zinc-500">
                          Final share price: {money(result.sharePrice)}
                        </p>

                        <h4 className="mt-4 text-xs font-bold uppercase tracking-wide text-amber-300">
                          Awards
                        </h4>
                        {result.awards.length > 0 ? (
                          <ul className="mt-2 space-y-1.5 text-sm text-zinc-200">
                            {result.awards.map((award) => {
                              const player = setup.players.find(
                                (candidate) => candidate.id === award.playerId,
                              );
                              return (
                                <li
                                  key={`${result.dynastyId}-${award.playerId}-${award.role}`}
                                  className="flex items-start justify-between gap-3"
                                >
                                  <span>
                                    <strong>{player?.name ?? "Player"}</strong>{" "}
                                    · {mergerRoleLabel(award.role)} (
                                    {award.shareCount} shares)
                                  </span>
                                  <span className="shrink-0 font-black text-emerald-300">
                                    +{money(award.amount)}
                                  </span>
                                </li>
                              );
                            })}
                          </ul>
                        ) : (
                          <p className="mt-2 text-sm text-zinc-500">
                            No shareholder bonuses were awarded.
                          </p>
                        )}

                        <h4 className="mt-4 text-xs font-bold uppercase tracking-wide text-cyan-300">
                          Share decisions
                        </h4>
                        {result.allocations.length > 0 ? (
                          <ul className="mt-2 space-y-2 text-sm text-zinc-300">
                            {result.allocations.map((allocation) => {
                              const player = setup.players.find(
                                (candidate) =>
                                  candidate.id === allocation.playerId,
                              );
                              return (
                                <li
                                  key={`${result.dynastyId}-${allocation.playerId}`}
                                  className="rounded-lg bg-zinc-900 p-2.5"
                                >
                                  <strong className="text-white">
                                    {player?.name ?? "Player"}
                                  </strong>
                                  <span className="mt-1 block text-xs leading-5 text-zinc-400">
                                    Kept {allocation.keptShares} · Sold{" "}
                                    {allocation.soldShares} for{" "}
                                    {money(allocation.saleProceeds)} · Exchanged{" "}
                                    {allocation.exchangedShares} for{" "}
                                    {allocation.receivedSurvivorShares}{" "}
                                    {survivor?.name ?? "surviving dynasty"}{" "}
                                    shares
                                  </span>
                                </li>
                              );
                            })}
                          </ul>
                        ) : (
                          <p className="mt-2 text-sm text-zinc-500">
                            No shares were owned, so no exchanges or sales were
                            made.
                          </p>
                        )}
                      </article>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={acknowledgeMergerResult}
                  className="mt-5 w-full rounded-xl bg-emerald-500 px-4 py-3 font-black text-zinc-950"
                >
                  {purchasePlayer?.kind === "human"
                    ? "Continue to buying shares"
                    : "Continue"}
                </button>
                {gameError && (
                  <p className="mt-3 text-xs font-semibold text-rose-300">
                    {gameError}
                  </p>
                )}
              </section>
            </div>
          )}

          {setup.pendingPurchase &&
            purchasePlayer?.kind === "human" &&
            !setup.mergerResult &&
            !requiresHandoff && (
              <div className="tinesty-above-navigation pointer-events-none fixed inset-x-3 z-50 flex justify-center sm:inset-x-auto sm:right-5 sm:justify-end">
                <section className="pointer-events-auto flex max-h-[46dvh] w-full max-w-sm flex-col rounded-3xl border border-emerald-400/60 bg-zinc-900/95 p-4 shadow-[0_0_30px_rgba(0,0,0,0.8)] backdrop-blur-md">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-300">
                        Buy shares
                      </p>
                      <h2 className="mt-1 text-xl font-black text-white">
                        Up to {setup.pendingPurchase.remainingShares} remaining
                      </h2>
                    </div>
                    <p className="font-black text-emerald-300">
                      {money(purchasePlayer.bank)}
                    </p>
                  </div>
                  {guidedPromptsEnabled && (
                    <p className="mt-2 text-xs leading-5 text-zinc-400">
                      Use − and + to prepare an order, review its total, then
                      buy the selected shares. You may finish without buying.
                    </p>
                  )}
                  <div className="mt-3 grid min-h-0 gap-2 overflow-y-auto px-0.5 py-0.5">
                    {setup.dynasties
                      .filter((dynasty) => dynasty.active)
                      .map((dynasty) => {
                        const price = dynastySharePrice(
                          dynasty.baseSharePrice,
                          dynasty.tiles.length,
                        );
                        const selected =
                          activePurchasePlan.shares[dynasty.id] ?? 0;
                        const canAdd =
                          selectedPurchaseCount <
                            setup.pendingPurchase!.remainingShares &&
                          selected < dynasty.availableShares &&
                          purchasePlayer.bank - selectedPurchaseCost - price >=
                            -setup.startingCapital * 0.5;
                        return (
                          <div
                            key={dynasty.id}
                            className="flex items-center justify-between gap-3 rounded-xl bg-zinc-950 p-3 ring-1 ring-zinc-700"
                          >
                            <span className="flex min-w-0 items-center gap-3">
                              <span
                                className={`size-5 shrink-0 rounded-full ring-2 ring-white/70 ${DYNASTY_COLOR_BUTTONS[dynasty.color].split(" ")[0]}`}
                                aria-label={`${dynasty.color} dynasty`}
                              />
                              <span className="min-w-0">
                                <span className="block truncate font-black text-white">
                                  {dynasty.name}
                                </span>
                                <span className="block text-xs text-zinc-500">
                                  {purchasePlayer.name} owns{" "}
                                  {purchasePlayer.shares[dynasty.id] ?? 0} ·{" "}
                                  {dynasty.availableShares} available
                                </span>
                              </span>
                            </span>
                            <span className="shrink-0 text-right">
                              <span className="block font-black text-amber-300">
                                {money(price)}
                              </span>
                              <span className="mt-1 flex items-center gap-2">
                                <button
                                  type="button"
                                  aria-label={`Remove one ${dynasty.name} share`}
                                  disabled={selected === 0}
                                  onClick={() =>
                                    adjustPurchasePlan(dynasty.id, -1)
                                  }
                                  className="grid size-8 place-items-center rounded-lg bg-zinc-800 text-lg font-black text-white disabled:opacity-30"
                                >
                                  −
                                </button>
                                <span className="w-5 text-center font-black text-white">
                                  {selected}
                                </span>
                                <button
                                  type="button"
                                  aria-label={`Add one ${dynasty.name} share`}
                                  disabled={!canAdd}
                                  onClick={() =>
                                    adjustPurchasePlan(dynasty.id, 1)
                                  }
                                  className="grid size-8 place-items-center rounded-lg bg-emerald-500 text-lg font-black text-zinc-950 disabled:opacity-30"
                                >
                                  +
                                </button>
                              </span>
                            </span>
                          </div>
                        );
                      })}
                  </div>
                  <div className="mt-3 rounded-xl bg-zinc-950/80 p-3 text-sm ring-1 ring-zinc-700">
                    <div className="flex justify-between gap-3 text-zinc-300">
                      <span>{selectedPurchaseCount} selected</span>
                      <strong className="text-amber-300">
                        {money(selectedPurchaseCost)}
                      </strong>
                    </div>
                    <div className="mt-1 flex justify-between gap-3 text-xs text-zinc-500">
                      <span>Projected bank</span>
                      <span>
                        {money(purchasePlayer.bank - selectedPurchaseCost)}
                      </span>
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={finishPurchases}
                      disabled={selectedPurchaseCount > 0}
                      className="w-full shrink-0 rounded-xl bg-zinc-800 px-3 py-3 font-black text-zinc-200 disabled:opacity-35"
                    >
                      Finish buying
                    </button>
                    <button
                      type="button"
                      onClick={buySelectedShares}
                      disabled={selectedPurchaseCount === 0}
                      className="w-full shrink-0 rounded-xl bg-emerald-500 px-3 py-3 font-black text-zinc-950 disabled:opacity-35"
                    >
                      Buy selected shares
                    </button>
                  </div>
                  {gameError && (
                    <p className="mt-3 text-xs font-semibold text-rose-300">
                      {gameError}
                    </p>
                  )}
                </section>
              </div>
            )}

          {inspectedDynasty && (
            <div
              className="fixed inset-0 z-[65] grid place-items-center bg-zinc-950/75 p-4 backdrop-blur-sm"
              onClick={() => setInspectedDynastyId(null)}
            >
              <section
                className="w-full max-w-sm rounded-3xl border border-zinc-600 bg-zinc-900 p-5 shadow-2xl"
                onClick={(event) => event.stopPropagation()}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`size-8 shrink-0 rounded-full ring-2 ring-white/70 ${DYNASTY_COLOR_BUTTONS[inspectedDynasty.color].split(" ")[0]}`}
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold uppercase tracking-[0.2em] text-zinc-400">
                      Dynasty shares
                    </p>
                    <h2 className="truncate text-2xl font-black text-white">
                      {inspectedDynasty.name}
                    </h2>
                  </div>
                </div>
                <p className="mt-3 text-sm text-zinc-400">
                  {inspectedDynasty.active
                    ? `${inspectedDynasty.tiles.length} tiles · ${money(dynastySharePrice(inspectedDynasty.baseSharePrice, inspectedDynasty.tiles.length))} per share`
                    : `Dissolved · ${money(inspectedDynasty.baseSharePrice)} restart base value`}
                </p>
                <DynastyShareDistribution
                  dynasty={inspectedDynasty}
                  players={setup.players}
                />
                <button
                  type="button"
                  onClick={() => setInspectedDynastyId(null)}
                  className="mt-5 w-full rounded-xl bg-violet-600 px-4 py-3 font-black text-white"
                >
                  Close
                </button>
              </section>
            </div>
          )}

          {inspectedPlayer && (
            <div
              className="fixed inset-0 z-[60] grid place-items-center bg-zinc-950/80 p-4 backdrop-blur-sm"
              onClick={() => setInspectedPlayerId(null)}
            >
              <section
                className="w-full max-w-sm rounded-3xl border border-violet-500/50 bg-zinc-900 p-5 shadow-2xl"
                onClick={(event) => event.stopPropagation()}
              >
                <TinestyPlayerAvatar
                  playerName={inspectedPlayer.name}
                  opponentId={inspectedPlayer.aiOpponentId}
                  avatarId={inspectedPlayer.avatarId}
                  avatarBackground={inspectedPlayer.avatarBackground}
                  className="mb-4 size-24 rounded-2xl"
                />
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-violet-300">
                  Player details
                </p>
                <h2 className="mt-1 text-2xl font-black text-white">
                  {inspectedPlayer.name}
                </h2>
                {inspectedPlayer.kind === "computer" && (
                  <AiOpponentBadge
                    opponentId={inspectedPlayer.aiOpponentId}
                    difficulty={inspectedPlayer.aiDifficulty}
                    className="mt-2"
                  />
                )}
                <p className="mt-3 text-sm text-zinc-400">Bank</p>
                <p className="text-2xl font-black text-emerald-300">
                  {money(inspectedPlayer.bank)}
                </p>

                <h3 className="mt-5 text-xs font-bold uppercase tracking-wide text-zinc-500">
                  Coordinate tiles
                </h3>
                <div className="mt-2 flex flex-wrap gap-2">
                  {inspectedPlayer.hand.map((coordinate, index) => (
                    <span
                      key={`${coordinate}-${index}`}
                      className="rounded-lg bg-amber-300 px-2.5 py-1.5 text-sm font-black text-zinc-950"
                    >
                      {coordinate}
                    </span>
                  ))}
                </div>

                <h3 className="mt-5 text-xs font-bold uppercase tracking-wide text-zinc-500">
                  Dynasty shares
                </h3>
                {setup.dynasties.some(
                  (dynasty) => (inspectedPlayer.shares[dynasty.id] ?? 0) > 0,
                ) ? (
                  <ul className="mt-2 space-y-2">
                    {setup.dynasties
                      .filter(
                        (dynasty) =>
                          (inspectedPlayer.shares[dynasty.id] ?? 0) > 0,
                      )
                      .map((dynasty) => {
                        const shares = inspectedPlayer.shares[dynasty.id] ?? 0;
                        const shareValue = dynasty.active
                          ? dynastySharePrice(
                              dynasty.baseSharePrice,
                              dynasty.tiles.length,
                            )
                          : 0;
                        return (
                          <li
                            key={dynasty.id}
                            className="rounded-xl bg-zinc-950 p-3 ring-1 ring-zinc-800"
                          >
                            <div className="flex items-center justify-between gap-3">
                              <span className="flex min-w-0 items-center gap-2">
                                <span
                                  className={`size-3 shrink-0 rounded-full ${DYNASTY_COLOR_BUTTONS[dynasty.color].split(" ")[0]}`}
                                  aria-label={`${dynasty.color} dynasty`}
                                />
                                <span className="truncate font-bold text-zinc-200">
                                  {dynasty.name}
                                </span>
                              </span>
                              <span className="shrink-0 text-sm font-black text-amber-300">
                                {shares} shares
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-zinc-500">
                              <span className="capitalize">
                                {dynasty.color}
                              </span>{" "}
                              ·{" "}
                              {dynasty.active
                                ? `${money(shareValue)} per share · ${money(shares * shareValue)} total value`
                                : `Dissolved · ${money(0)} current value · ${money(dynasty.baseSharePrice)} restart base`}
                            </p>
                          </li>
                        );
                      })}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-zinc-500">
                    No dynasty shares.
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => setInspectedPlayerId(null)}
                  className="mt-5 w-full rounded-xl bg-violet-600 px-4 py-3 font-black text-white"
                >
                  Close
                </button>
              </section>
            </div>
          )}

          {exchangeCoordinate && (
            <div
              className="fixed inset-0 z-[70] grid place-items-center bg-zinc-950/80 p-4 backdrop-blur-sm"
              onClick={() => setExchangeCoordinate(null)}
            >
              <section
                className="w-full max-w-sm rounded-3xl border border-rose-500/50 bg-zinc-900 p-5 shadow-2xl"
                onClick={(event) => event.stopPropagation()}
              >
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-rose-300">
                  Unplayable tile
                </p>
                <h2 className="mt-1 text-2xl font-black text-white">
                  Exchange {exchangeCoordinate}?
                </h2>
                <p className="mt-2 text-sm leading-6 text-zinc-400">
                  The game will redraw until it finds a playable coordinate.
                  Your turn will continue.
                </p>
                <div className="mt-5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setExchangeCoordinate(null)}
                    className="rounded-xl bg-zinc-800 px-4 py-3 font-bold text-zinc-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={confirmExchange}
                    className="rounded-xl bg-rose-600 px-4 py-3 font-black text-white"
                  >
                    Exchange
                  </button>
                </div>
              </section>
            </div>
          )}

          {requiresHandoff && interactionPlayer && handoffKey && (
            <div className="fixed inset-0 z-[100] grid place-items-center bg-zinc-950 p-5">
              <LocalHumanHandoffPanel
                playerName={interactionPlayer.name}
                avatarId={interactionPlayer.avatarId}
                avatarBackground={interactionPlayer.avatarBackground}
                description={`Hand the device to ${interactionPlayer.name}. Their tiles and game decisions stay covered until they are ready.`}
                confirmLabel={`I'm ${interactionPlayer.name} — continue`}
                onConfirm={() => setAcknowledgedHandoffKey(handoffKey)}
              />
            </div>
          )}

          {showGuidedIntro && guidedPromptsEnabled && (
            <div className="fixed inset-0 z-[110] grid place-items-center overflow-y-auto bg-zinc-950/95 p-4">
              <section className="my-auto w-full max-w-md rounded-3xl border border-violet-500/60 bg-zinc-900 p-6 shadow-2xl">
                <p className="text-xs font-bold uppercase tracking-[0.24em] text-violet-300">
                  Welcome to <TinestyGameName prefix="Investment" />
                </p>
                <h2 className="mt-2 text-2xl font-black text-white">
                  Build, invest, and finish richest
                </h2>
                <ol className="mt-4 space-y-3 text-sm leading-6 text-zinc-300">
                  <li>
                    <strong className="text-amber-300">
                      1. Play a coordinate.
                    </strong>{" "}
                    Your hand is highlighted directly on the board.
                  </li>
                  <li>
                    <strong className="text-violet-300">
                      2. Shape dynasties.
                    </strong>{" "}
                    Connect tiles edge-to-edge to create, grow, split, or merge
                    them.
                  </li>
                  <li>
                    <strong className="text-emerald-300">3. Buy shares.</strong>{" "}
                    Invest in active dynasties after placing a tile.
                  </li>
                  <li>
                    <strong className="text-cyan-300">
                      4. Watch ownership.
                    </strong>{" "}
                    Tap a dynasty or player for share and bank details.
                  </li>
                </ol>
                <p className="mt-4 text-xs leading-5 text-zinc-500">
                  The complete rules remain available in the Rules and how to
                  play section throughout the game.
                </p>
                <button
                  type="button"
                  onClick={dismissGuidedIntro}
                  className="mt-6 w-full rounded-xl bg-violet-600 px-4 py-3 font-black text-white"
                >
                  Start playing
                </button>
                <button
                  type="button"
                  onClick={() => setGuidedPrompts(false)}
                  className="mt-2 w-full rounded-xl bg-zinc-800 px-4 py-3 text-sm font-bold text-zinc-300"
                >
                  Turn off guided prompts
                </button>
              </section>
            </div>
          )}
        </section>
      )}
    </main>
  );
}
