"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAppState } from "@/components/AppState";
import { aiPresentationDelay } from "@/lib/aiPresentation";
import { useAiTurnAdvance } from "@/lib/aiTurnAdvance";
import {
  advanceHighRollerComputer,
  bankHighRollerTurn,
  canBankHighRollerTurn,
  chooseHighRollerCarry,
  createHighRollerGame,
  currentHighRollerPlayer,
  finishHighRollerBust,
  highRollerComputerActionKey,
  HIGH_ROLLER_RULES,
  keepHighRollerTiles,
  revealAllHighRollerTiles,
  revealHighRollerTile,
  scoreHighRollerSelection,
  toggleHighRollerTile,
  validateHighRollerGameState,
  type HighRollerGameState,
  type HighRollerComputerReview,
  type HighRollerFace,
  type HighRollerLength,
  type HighRollerMode,
} from "@/lib/highRoller";
import { CollapsiblePanel } from "@/components/CollapsiblePanel";
import { LocalSeatSetup } from "@/components/LocalSeatSetup";
import { AiOpponentSetup } from "@/components/AiOpponentSetup";
import { AiOpponentBadge } from "@/components/AiOpponentBadge";
import { TinestyPlayerAvatar } from "@/components/PlayerAvatar";
import { AiTurnPanel } from "@/components/AiTurnPanel";
import { useLocalGameSession } from "@/components/useLocalGameSession";
import { useLocalCareerResults } from "@/components/useLocalCareerResult";
import { GeneratedPlayerAvatars } from "@/components/GeneratedPlayerAvatars";
import { LocalGameResultPanel } from "@/components/LocalGameResultPanel";
import { LocalGameResultActions } from "@/components/LocalGameResultActions";
import { LocalGameLeaveButton } from "@/components/LocalGameLeaveButton";
import { LocalHumanHandoffPanel } from "@/components/LocalHumanHandoffPanel";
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

function bustedSaveStatus(game: HighRollerGameState) {
  return game.status === "finished"
    ? ("completed" as const)
    : ("active" as const);
}

const PIP_POSITIONS: Record<HighRollerFace, readonly number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function DiceFace({
  face,
  compact = false,
}: {
  face: HighRollerFace;
  compact?: boolean;
}) {
  const positions = PIP_POSITIONS[face];
  return (
    <span
      className={`grid aspect-square grid-cols-3 grid-rows-3 place-items-center ${compact ? "size-10" : "size-[90%]"}`}
      aria-label={`${face}`}
    >
      {Array.from({ length: 9 }, (_, position) => (
        <span
          key={position}
          className={
            positions.includes(position)
              ? `${compact ? "size-2.5" : "size-4 sm:size-5"} rounded-full bg-current shadow-sm`
              : "size-1"
          }
        />
      ))}
    </span>
  );
}

function keptIndexesForRoll(
  roll: readonly HighRollerFace[],
  kept: readonly HighRollerFace[],
): Set<number> {
  const remaining = [...kept];
  const indexes = new Set<number>();
  roll.forEach((face, index) => {
    const keptIndex = remaining.indexOf(face);
    if (keptIndex < 0) return;
    indexes.add(index);
    remaining.splice(keptIndex, 1);
  });
  return indexes;
}

function rulesReference() {
  return (
    <div className="space-y-4 text-sm leading-6 text-zinc-300">
      <section>
        <h3 className="font-black text-white">Objective</h3>
        <p>
          Be first to bank exactly the selected target. Going over the target
          busts the turn.
        </p>
      </section>
      <section>
        <h3 className="font-black text-white">Reveal and keep</h3>
        <p>
          Press every available tile to reveal a number from 1 through 6. Then
          select a valid scoring combination to keep. Continue with the
          remaining tiles or bank the session.
        </p>
      </section>
      <section>
        <h3 className="font-black text-white">Basic scoring</h3>
        <p>
          Each 1 scores 10 and each 5 scores 5. Three 1s score 100; three of
          another number score ten times that number. Special six-tile
          combinations have reduced Busted values.
        </p>
      </section>
      <section>
        <h3 className="font-black text-white">Getting on the board</h3>
        <p>
          Your first bank must be at least {HIGH_ROLLER_RULES.entryScore} points
          earned in one session. After that, you may bank any positive session
          score—even before rolling your last available tile.
        </p>
      </section>
      <section>
        <h3 className="font-black text-white">Carry over</h3>
        <p>
          A player already on the board may continue a previous player&apos;s
          non-busting session using its remaining tiles. The continuing player
          must roll at least once before banking. The previous player keeps what
          they banked.
        </p>
      </section>
      <p className="rounded-xl bg-amber-400/10 p-3 text-xs text-amber-200 ring-1 ring-amber-500/30">
        Draft rules {HIGH_ROLLER_RULES.version}. Scoring values will be tuned
        through playtesting.
      </p>
    </div>
  );
}

export function HighRollerGame() {
  const { aiAnimationSpeed } = useAppState();
  const [mode, setMode] = useState<HighRollerMode>("offline");
  const [length, setLength] = useState<HighRollerLength>("normal");
  const [playerCount, setPlayerCount] = useState(2);
  const [humanPlayerCount, setHumanPlayerCount] = useState(1);
  const [humanPlayerIdentities, setHumanPlayerIdentities] = useState(() =>
    generatePlayerIdentities(8, () => 0),
  );
  const humanPlayerNames = humanPlayerIdentities.map(({ displayName }) => displayName);
  const [aiPlayers, setAiPlayers] = useState(() =>
    randomizedAiSeatConfigurations(8),
  );
  const [game, setGame] = useState<HighRollerGameState | null>(null);
  const [readyTurnNumber, setReadyTurnNumber] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [computerReview, setComputerReview] =
    useState<HighRollerComputerReview | null>(null);
  const resumeIntentHandled = useRef(false);
  const {
    saveId,
    activeLocalPlayer,
    localProfiles,
    savedGame,
    ready: saveReady,
    error: saveError,
  } = useLocalGameSession({
    gameId: "high-roller",
    rulesVersion: HIGH_ROLLER_RULES.version,
    game,
    validate: validateHighRollerGameState,
    status: bustedSaveStatus,
    progressLabel: game
      ? `Turn ${game.turnNumber} · ${game.length}`
      : undefined,
  });

  const currentPlayer = game ? currentHighRollerPlayer(game) : null;
  const availableTiles = game?.tiles.filter((tile) => !tile.kept) ?? [];
  const allAvailableRevealed =
    availableTiles.length > 0 &&
    availableTiles.every((tile) => tile.value != null);
  const selectedScore = useMemo(() => {
    if (!game) return null;
    return scoreHighRollerSelection(
      game.tiles
        .filter((tile) => tile.selected && tile.value != null)
        .map((tile) => tile.value!),
    );
  }, [game]);
  const humanPlayerTotal =
    game?.players.filter((player) => player.kind === "human").length ?? 0;
  const handoffRequired = Boolean(
    game &&
    requiresLocalHumanHandoff({
      humanPlayerCount: humanPlayerTotal,
      activePlayerIsHuman: currentPlayer?.kind === "human",
      acknowledged: readyTurnNumber === game.turnNumber,
    }),
  );
  const canBank = Boolean(
    game && currentPlayer && canBankHighRollerTurn(game, currentPlayer.id),
  );
  const displayedTiles = useMemo(
    () =>
      game
        ? [...game.tiles].sort(
            (left, right) =>
              Number(left.kept) - Number(right.kept) || left.id - right.id,
          )
        : [],
    [game],
  );
  const computerPlayers = reconcileAiSeatConfigurations(
    aiPlayers,
    playerCount - humanPlayerCount,
  );
  const careerResults = useMemo(() => {
    if (!game || game.status !== "finished") return null;
    const humans = game.players.filter((player) => player.kind === "human");
    const computers = game.players.filter(
      (player) => player.kind === "computer" && player.aiOpponentId !== null,
    );
    return localCareerSeatProfiles(
      humans.map(({ name }) => name),
      localProfiles,
      activeLocalPlayer.id,
    ).map(({ playerName, profileId }) => {
      const player = humans.find(({ name }) => name === playerName)!;
      const won = game.winnerId === player.id;
      return {
        profileId,
        result: {
          gameId: "high-roller",
          completionKey: localCareerCompletionKey("high-roller", game),
          won,
          personalBest: {
            label: "Best bank",
            value: player.score,
            unit: "points",
            direction: "max" as const,
          },
          achievementIds: won ? ["high-roller:exact-finish"] : [],
          opponentIds: computers.map(({ aiOpponentId }) => aiOpponentId!),
          defeatedOpponentIds: won
            ? computers.map(({ aiOpponentId }) => aiOpponentId!)
            : [],
        },
      };
    });
  }, [activeLocalPlayer.id, game, localProfiles]);
  useLocalCareerResults(careerResults);

  const performComputerAction = useCallback(() => {
    if (!game) return;
    const step = advanceHighRollerComputer(game);
    setComputerReview(step.review);
    setGame(step.state);
  }, [game]);
  const advanceComputer = useAiTurnAdvance({
    enabled: Boolean(
      game?.status === "playing" &&
      currentPlayer?.kind === "computer" &&
      !computerReview,
    ),
    turnKey: game ? highRollerComputerActionKey(game) : "",
    delayMs: aiPresentationDelay(aiAnimationSpeed),
    onAdvance: performComputerAction,
  });

  useEffect(() => {
    if (!computerReview) return;
    const timer = window.setTimeout(() => setComputerReview(null), 15_000);
    return () => window.clearTimeout(timer);
  }, [computerReview]);

  useEffect(() => {
    if (!game?.pendingBust || currentPlayer?.kind !== "human") return;
    const bustedPlayerId = currentPlayer.id;
    const timer = window.setTimeout(() => {
      setGame((current) =>
        current?.pendingBust &&
        currentHighRollerPlayer(current).id === bustedPlayerId
          ? finishHighRollerBust(current, bustedPlayerId)
          : current,
      );
    }, 1_500);
    return () => window.clearTimeout(timer);
  }, [currentPlayer?.id, currentPlayer?.kind, game?.pendingBust]);

  function createGame(replaceCompleted = false) {
    setError(null);
    if (mode === "online") {
      setError(
        "Online invitations and server-authoritative turns are not connected yet. Choose offline to play this foundation build.",
      );
      return;
    }
    if (
      !replaceCompleted &&
      saveReady &&
      savedGame?.status === "playing" &&
      !window.confirm("Create a new game and replace the saved Busted session?")
    )
      return;
    try {
      const created = createHighRollerGame({
        mode,
        length,
        playerCount,
        humanPlayerCount,
        humanPlayerNames,
        humanPlayerIdentities: humanPlayerIdentities.slice(0, humanPlayerCount),
        aiPlayers: computerPlayers,
      });
      setGame(created);
      setComputerReview(null);
      setReadyTurnNumber(created.turnNumber);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Unable to create the game.",
      );
    }
  }

  const resumeGame = useCallback(() => {
    try {
      if (!savedGame) throw new Error("No saved Busted game is available yet.");
      const savedPlayer = currentHighRollerPlayer(savedGame);
      const resumed =
        savedGame.carryOffer && savedPlayer.score === 0
          ? chooseHighRollerCarry(savedGame, savedPlayer.id, false)
          : savedGame;
      setGame(resumed);
      setComputerReview(null);
      setReadyTurnNumber(resumed.turnNumber);
      setError(null);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Unable to resume the game.",
      );
    }
  }, [savedGame]);

  useEffect(() => {
    if (
      resumeIntentHandled.current ||
      !saveReady ||
      !savedGame ||
      saveError ||
      game
    )
      return;
    const requestedSaveId = new URLSearchParams(window.location.search).get(
      "resume",
    );
    if (requestedSaveId !== saveId) return;
    resumeIntentHandled.current = true;
    const timer = window.setTimeout(resumeGame, 0);
    return () => window.clearTimeout(timer);
  }, [game, resumeGame, saveError, saveId, saveReady, savedGame]);

  if (!game) {
    return (
      <main className="mx-auto min-h-dvh w-full max-w-5xl px-3 pb-[var(--tinesty-navigation-offset)] pt-[max(1rem,env(safe-area-inset-top))] sm:px-5">
        <header className="rounded-3xl border border-fuchsia-700/40 bg-gradient-to-br from-fuchsia-950/50 via-zinc-950 to-violet-950/40 p-5 shadow-xl sm:p-7">
          <p className="text-xs font-bold uppercase tracking-[0.24em] text-fuchsia-300">
            Tinesty tile game
          </p>
          <h1 className="mt-1 text-3xl font-black tracking-tight text-zinc-100">
            Busted
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-300 sm:text-base">
            Reveal number tiles, build scoring combinations, and know when to
            bank.
          </p>
          <p className="mt-3 inline-flex rounded-full bg-fuchsia-400/10 px-3 py-1 text-xs font-semibold text-fuchsia-200 ring-1 ring-fuchsia-500/30">
            Playable foundation · rules {HIGH_ROLLER_RULES.version}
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
                    className={`rounded-xl px-3 py-3 text-sm font-bold capitalize ring-1 ${mode === choice ? "bg-violet-600 text-white ring-violet-400" : "bg-zinc-950 text-zinc-300 ring-zinc-700"}`}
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
                    totalOptions={[2, 3, 4, 5, 6, 7, 8]}
                    totalPlayers={playerCount}
                    humanPlayers={humanPlayerCount}
                    onTotalPlayersChange={setPlayerCount}
                    onHumanPlayersChange={setHumanPlayerCount}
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
                <div className="mt-2 grid grid-cols-4 gap-2">
                  {Array.from({ length: 7 }, (_, index) => index + 2).map(
                    (count) => (
                      <button
                        key={count}
                        type="button"
                        onClick={() => setPlayerCount(count)}
                        aria-pressed={playerCount === count}
                        className={`rounded-xl py-2.5 text-sm font-bold ring-1 ${playerCount === count ? "bg-violet-600 text-white ring-violet-400" : "bg-zinc-950 text-zinc-300 ring-zinc-700"}`}
                      >
                        {count}
                      </button>
                    ),
                  )}
                </div>
              </fieldset>
            )}
            <fieldset className="mt-5">
              <legend className="text-sm font-semibold text-zinc-300">
                Game length
              </legend>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {(
                  Object.keys(HIGH_ROLLER_RULES.targets) as HighRollerLength[]
                ).map((choice) => (
                  <button
                    key={choice}
                    type="button"
                    onClick={() => setLength(choice)}
                    className={`rounded-xl px-2 py-3 text-xs font-bold capitalize ring-1 ${length === choice ? "bg-amber-400 text-zinc-950 ring-amber-200" : "bg-zinc-950 text-zinc-300 ring-zinc-700"}`}
                  >
                    {choice}
                    <span className="mt-0.5 block font-normal">
                      {HIGH_ROLLER_RULES.targets[choice]}
                    </span>
                  </button>
                ))}
              </div>
            </fieldset>
            <button
              type="button"
              onClick={() => createGame()}
              className="mt-5 w-full rounded-xl bg-violet-600 px-4 py-3 font-bold text-white shadow-lg hover:bg-violet-500"
            >
              {mode === "offline"
                ? "Create offline game"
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
                onClick={resumeGame}
                className="mt-3 w-full rounded-xl bg-zinc-800 px-4 py-3 font-bold text-zinc-100 ring-1 ring-zinc-600"
              >
                {savedGame.status === "finished"
                  ? "View last result"
                  : `Resume turn ${savedGame.turnNumber}`}
              </button>
            )}
            {saveError && (
              <p className="mt-3 text-xs font-semibold text-rose-300">
                {saveError}
              </p>
            )}
            {error && (
              <p className="mt-3 text-xs font-semibold text-rose-300">
                {error}
              </p>
            )}
            <CollapsiblePanel
              title="Rules and how to play"
              className="mt-4 rounded-xl bg-zinc-950/70 ring-1 ring-zinc-700"
            >
              {rulesReference()}
            </CollapsiblePanel>
          </div>
          <div className="grid min-h-[26rem] place-items-center rounded-3xl border border-zinc-800 bg-zinc-950/70 p-6">
            <div className="grid w-full max-w-md grid-cols-2 gap-5 sm:grid-cols-3">
              {Array.from({ length: 6 }, (_, index) => (
                <div
                  key={index}
                  className="tinesty-raised-tile grid aspect-square place-items-center rounded-3xl border-2 border-zinc-600 bg-gradient-to-br from-zinc-700 to-zinc-900 text-3xl font-black text-zinc-400"
                >
                  ?
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
    );
  }

  const winner = game.winnerId
    ? game.players.find((player) => player.id === game.winnerId)
    : null;
  if (winner && !computerReview) {
    const standings = [...game.players].sort(
      (left, right) => right.score - left.score,
    );
    return (
      <LocalGameResultPanel
        eyebrow="Exact score"
        headline={`${winner.name} wins!`}
        tone="violet"
        celebration
        actions={
          <LocalGameResultActions
            onRematch={() => createGame(true)}
            onChangeSetup={() => setGame(null)}
          />
        }
      >
        <p className="mt-2 text-zinc-300">
          Great game. {winner.score} points exactly.
        </p>
        <ol className="mt-6 space-y-2 text-left">
          {standings.map((player, index) => (
            <li
              key={player.id}
              className="flex items-center justify-between rounded-xl bg-zinc-950/55 px-4 py-3"
            >
              <span className="flex min-w-0 items-center gap-2 font-bold text-white">
                <TinestyPlayerAvatar
                  playerName={player.name}
                  opponentId={
                    player.kind === "computer" ? player.aiOpponentId : null
                  }
                  avatarId={player.avatarId}
                  avatarBackground={player.avatarBackground}
                  className="size-10"
                />
                <span className="truncate">
                  {index + 1}. {player.name}
                </span>
              </span>
              <span className="text-sm font-black text-amber-300">
                {player.score} points
              </span>
            </li>
          ))}
        </ol>
      </LocalGameResultPanel>
    );
  }
  return (
    <main className="mx-auto min-h-dvh w-full max-w-4xl px-3 pb-[var(--tinesty-navigation-offset)] pt-[max(1rem,env(safe-area-inset-top))] sm:px-5">
      <section className="space-y-4">
        <div className="rounded-2xl border border-fuchsia-700/50 bg-gradient-to-r from-fuchsia-950/45 to-zinc-900 p-4 shadow-lg">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-fuchsia-300">
                Turn {game.turnNumber} · {currentPlayer?.name}
              </p>
              <h1 className="text-xl font-black text-zinc-100">Busted</h1>
            </div>
            <div className="text-right">
              <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                Session
              </p>
              <p className="text-2xl font-black text-amber-300">
                {game.turnScore}
              </p>
            </div>
          </div>
          <div className="mt-2 flex items-center justify-between gap-3 text-xs text-zinc-400">
            <p>
              Exact target: {game.targetScore} · {game.length}
            </p>
            <p className="font-bold text-violet-200">
              {availableTiles.length}{" "}
              {availableTiles.length === 1 ? "die" : "dice"} remaining
            </p>
          </div>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {game.turnOrder.map((id) => {
            const player = game.players.find(
              (candidate) => candidate.id === id,
            )!;
            return (
              <div
                key={id}
                className={`min-w-44 rounded-xl px-3 py-2 ring-1 ${player.id === currentPlayer?.id ? "bg-violet-950/70 ring-violet-500" : "bg-zinc-900 ring-zinc-800"}`}
              >
                <div className="flex items-center gap-2">
                  <TinestyPlayerAvatar
                    playerName={player.name}
                    opponentId={
                      player.kind === "computer" ? player.aiOpponentId : null
                    }
                    avatarId={player.avatarId}
                    avatarBackground={player.avatarBackground}
                    className="size-10"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-[0.7rem] font-bold text-zinc-300">
                      {player.name}
                    </p>
                    <p className="text-lg font-black leading-6 text-white">
                      {player.score}
                      <span className="text-[0.65rem] font-normal text-zinc-500">
                        {" "}
                        / {game.targetScore}
                      </span>
                    </p>
                  </div>
                </div>
                {player.kind === "computer" && (
                  <AiOpponentBadge
                    opponentId={player.aiOpponentId}
                    difficulty={player.aiDifficulty}
                    className="mt-1 max-w-full"
                  />
                )}
              </div>
            );
          })}
        </div>

        {game.status === "playing" &&
          currentPlayer?.kind === "computer" &&
          !computerReview && (
            <AiTurnPanel
              className="!rounded-2xl !p-4"
              playerName={currentPlayer.name}
              opponentId={currentPlayer.aiOpponentId}
              difficulty={currentPlayer.aiDifficulty}
              description="The computer rolls and keeps through the same visible game engine."
              onPlayNow={advanceComputer}
            />
          )}

        <div className="rounded-3xl border border-zinc-800 bg-zinc-950/80 p-3 sm:p-4">
          <div className="mx-auto grid w-full max-w-sm grid-cols-3 gap-2 sm:gap-3">
            {displayedTiles.map((tile) => {
              const canReveal =
                currentPlayer?.kind === "human" &&
                !computerReview &&
                !handoffRequired &&
                !game.carryOffer &&
                !tile.kept &&
                tile.value == null;
              const canSelect =
                currentPlayer?.kind === "human" &&
                !computerReview &&
                !handoffRequired &&
                allAvailableRevealed &&
                !tile.kept &&
                tile.value != null;
              return (
                <button
                  key={tile.id}
                  type="button"
                  disabled={!canReveal && !canSelect}
                  data-selected={tile.selected}
                  onClick={() =>
                    setGame((current) =>
                      current
                        ? tile.value == null
                          ? revealHighRollerTile(
                              current,
                              currentPlayer!.id,
                              tile.id,
                            )
                          : toggleHighRollerTile(
                              current,
                              currentPlayer!.id,
                              tile.id,
                            )
                        : current,
                    )
                  }
                  className={`tinesty-raised-tile tinesty-tile-button grid aspect-square place-items-center rounded-2xl border-2 p-1 ${tile.kept ? "border-emerald-600 bg-emerald-950/70 text-emerald-300 opacity-60" : tile.selected ? "border-amber-200 bg-amber-400 text-zinc-950" : tile.value != null ? "border-violet-300 bg-gradient-to-br from-violet-600 to-fuchsia-800 text-white" : "border-zinc-500 bg-gradient-to-br from-zinc-700 to-zinc-900 text-zinc-300"}`}
                >
                  {tile.value == null ? (
                    <span className="text-base font-black sm:text-xl">
                      PRESS
                    </span>
                  ) : (
                    <DiceFace face={tile.value} />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {game.status === "playing" &&
          currentPlayer?.kind === "human" &&
          !computerReview &&
          !handoffRequired &&
          !game.carryOffer &&
          !game.pendingBust &&
          availableTiles.some((tile) => tile.value == null) && (
            <button
              type="button"
              onClick={() =>
                setGame((current) =>
                  current
                    ? revealAllHighRollerTiles(current, currentPlayer.id)
                    : current,
                )
              }
              className="w-full rounded-xl bg-violet-600 px-4 py-3 font-black text-white shadow-lg hover:bg-violet-500"
            >
              Roll all {availableTiles.length}{" "}
              {availableTiles.length === 1 ? "die" : "dice"}
            </button>
          )}
        {game.message && (
          <p className="rounded-xl bg-fuchsia-950/55 px-4 py-3 text-sm font-bold text-fuchsia-200 ring-1 ring-fuchsia-700">
            {game.message}
          </p>
        )}
        {game.status === "playing" &&
          !game.pendingBust &&
          currentPlayer?.kind === "human" &&
          !computerReview &&
          !handoffRequired &&
          !game.carryOffer && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={!allAvailableRevealed || selectedScore == null}
                  onClick={() =>
                    setGame((current) =>
                      current
                        ? keepHighRollerTiles(current, currentPlayer.id)
                        : current,
                    )
                  }
                  className="rounded-xl bg-amber-400 px-4 py-3 font-black text-zinc-950 disabled:opacity-35"
                >
                  Keep{selectedScore ? ` +${selectedScore}` : " selected"}
                </button>
                <button
                  type="button"
                  disabled={!canBank}
                  onClick={() =>
                    setGame((current) =>
                      current
                        ? bankHighRollerTurn(current, currentPlayer.id)
                        : current,
                    )
                  }
                  className="rounded-xl bg-emerald-600 px-4 py-3 font-black text-white disabled:opacity-35"
                >
                  Bank {game.turnScore}
                </button>
              </div>
              {currentPlayer.score === 0 &&
                game.turnScore < HIGH_ROLLER_RULES.entryScore && (
                  <p className="text-center text-xs font-semibold text-zinc-400">
                    Reach {HIGH_ROLLER_RULES.entryScore} points in this session
                    to get on the board.
                  </p>
                )}
            </>
          )}
        {game.pendingBust &&
          currentPlayer?.kind === "human" &&
          !computerReview && (
            <p className="rounded-2xl bg-rose-600 px-4 py-5 text-center text-3xl font-black text-white shadow-xl">
              Busted!
            </p>
          )}

        <CollapsiblePanel title="Rules and scoring">
          {rulesReference()}
        </CollapsiblePanel>
        {saveError && (
          <p className="rounded-xl bg-rose-950/60 px-4 py-3 text-sm text-rose-200 ring-1 ring-rose-800">
            {saveError}
          </p>
        )}
        <LocalGameLeaveButton
          onLeave={() => setGame(null)}
          saveError={saveError}
          className="w-full rounded-xl bg-zinc-800 px-4 py-3 font-bold text-zinc-200 ring-1 ring-zinc-700"
        />
      </section>

      {computerReview && (
        <div className="fixed inset-0 z-[125] grid place-items-center overflow-y-auto bg-zinc-950/95 p-5">
          <div className="w-full max-w-lg rounded-3xl border border-fuchsia-600 bg-zinc-900 p-6 text-center shadow-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-fuchsia-300">
              Computer turn complete
            </p>
            <h2 className="mt-2 text-3xl font-black text-white">
              {computerReview.playerName}
            </h2>
            <p className="mt-2 text-lg font-bold text-amber-300">
              {computerReview.result}
            </p>
            <p className="mt-1 text-sm font-semibold text-zinc-400">
              Session total: {computerReview.sessionScore}
            </p>
            <div className="mt-5 space-y-3 text-left">
              {computerReview.rolls.map((roll, rollIndex) => {
                const keptIndexes = keptIndexesForRoll(
                  roll,
                  computerReview.keeps[rollIndex] ?? [],
                );
                return (
                  <div key={rollIndex}>
                    <p className="mb-1 text-xs font-bold uppercase tracking-wider text-zinc-500">
                      Roll {rollIndex + 1}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {roll.map((face, faceIndex) => (
                        <span
                          key={faceIndex}
                          className={`relative grid size-12 place-items-center rounded-lg text-white ring-2 ${keptIndexes.has(faceIndex) ? "bg-emerald-700 ring-emerald-300" : "bg-violet-800 ring-violet-500/50"}`}
                        >
                          <DiceFace face={face} compact />
                          {keptIndexes.has(faceIndex) && (
                            <span className="absolute -right-1 -top-1 rounded-full bg-emerald-300 px-1.5 py-0.5 text-[0.55rem] font-black uppercase leading-none text-emerald-950">
                              Kept
                            </span>
                          )}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="mt-5 text-sm text-zinc-400">
              The next turn will appear automatically after 15 seconds.
            </p>
            <button
              type="button"
              onClick={() => setComputerReview(null)}
              className="mt-4 w-full rounded-xl bg-violet-600 px-4 py-3 font-black text-white"
            >
              Continue now
            </button>
          </div>
        </div>
      )}

      {handoffRequired && !computerReview && currentPlayer && (
        <div className="fixed inset-0 z-[120] grid place-items-center overflow-y-auto bg-zinc-950/95 p-6">
          <LocalHumanHandoffPanel
            playerName={currentPlayer.name}
            avatarId={currentPlayer.avatarId}
            avatarBackground={currentPlayer.avatarBackground}
            description="Only the active player should continue beyond this screen."
            onConfirm={() => setReadyTurnNumber(game.turnNumber)}
          >
            {game.lastTurnSummary && (
              <details className="mt-5 rounded-xl bg-zinc-950/70 text-left ring-1 ring-zinc-700">
                <summary className="cursor-pointer select-none px-4 py-3 text-sm font-bold text-zinc-200">
                  Previous turn: {game.lastTurnSummary.playerName}
                </summary>
                <div className="border-t border-zinc-800 p-4">
                  <p className="text-sm font-bold text-amber-300">
                    {game.lastTurnSummary.result}
                  </p>
                  <p className="mt-1 text-xs text-zinc-400">
                    Session total: {game.lastTurnSummary.sessionScore}
                  </p>
                  <div className="mt-3 space-y-3">
                    {game.lastTurnSummary.rolls.map((roll, rollIndex) => {
                      const keptIndexes = keptIndexesForRoll(
                        roll,
                        game.lastTurnSummary?.keeps[rollIndex] ?? [],
                      );
                      return (
                        <div key={rollIndex}>
                          <p className="mb-1 text-[0.65rem] font-bold uppercase tracking-wider text-zinc-500">
                            Roll {rollIndex + 1}
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {roll.map((face, faceIndex) => (
                              <span
                                key={faceIndex}
                                className={`relative grid size-11 place-items-center rounded-lg text-white ring-2 ${keptIndexes.has(faceIndex) ? "bg-emerald-700 ring-emerald-300" : "bg-violet-800 ring-violet-500/50"}`}
                              >
                                <DiceFace face={face} compact />
                                {keptIndexes.has(faceIndex) && (
                                  <span className="absolute -right-1 -top-1 rounded-full bg-emerald-300 px-1 py-0.5 text-[0.5rem] font-black uppercase leading-none text-emerald-950">
                                    Kept
                                  </span>
                                )}
                              </span>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </details>
            )}
          </LocalHumanHandoffPanel>
        </div>
      )}

      {game.carryOffer &&
        currentPlayer?.kind === "human" &&
        currentPlayer.score > 0 &&
        !computerReview &&
        !handoffRequired && (
          <div className="fixed inset-0 z-[110] grid place-items-center bg-zinc-950/90 p-6">
            <div className="w-full max-w-md rounded-3xl border border-amber-500 bg-zinc-900 p-6 text-center shadow-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-300">
                Carry-over opportunity
              </p>
              <h2 className="mt-2 text-2xl font-black text-white">
                Continue {game.carryOffer.score} points?
              </h2>
              <p className="mt-2 text-sm text-zinc-400">
                Use the{" "}
                {game.carryOffer.tiles.filter((tile) => !tile.kept).length}{" "}
                remaining{" "}
                {game.carryOffer.tiles.filter((tile) => !tile.kept).length === 1
                  ? "die"
                  : "dice"}{" "}
                and build on the last session.
              </p>
              <div className="mt-5 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setGame((current) =>
                      current
                        ? chooseHighRollerCarry(
                            current,
                            currentPlayer.id,
                            false,
                          )
                        : current,
                    )
                  }
                  className="rounded-xl bg-zinc-700 px-4 py-3 font-bold text-white"
                >
                  Start fresh
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setGame((current) =>
                      current
                        ? chooseHighRollerCarry(current, currentPlayer.id, true)
                        : current,
                    )
                  }
                  className="rounded-xl bg-amber-400 px-4 py-3 font-black text-zinc-950"
                >
                  Continue
                </button>
              </div>
            </div>
          </div>
        )}
    </main>
  );
}
