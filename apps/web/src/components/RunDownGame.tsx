"use client";

import { useCallback, useMemo, useState } from "react";
import { useAppState } from "@/components/AppState";
import { aiPresentationDelay } from "@/lib/aiPresentation";
import { useAiTurnAdvance } from "@/lib/aiTurnAdvance";
import { CollapsiblePanel } from "@/components/CollapsiblePanel";
import { useLocalGameSession } from "@/components/useLocalGameSession";
import { useLocalCareerResults } from "@/components/useLocalCareerResult";
import { LocalGameResultActions } from "@/components/LocalGameResultActions";
import { LocalSeatSetup } from "@/components/LocalSeatSetup";
import { AiOpponentSetup } from "@/components/AiOpponentSetup";
import { AiOpponentBadge } from "@/components/AiOpponentBadge";
import { AiTurnPanel } from "@/components/AiTurnPanel";
import { LocalGameResultPanel } from "@/components/LocalGameResultPanel";
import { LocalGameLeaveButton } from "@/components/LocalGameLeaveButton";
import { LocalHumanHandoffPanel } from "@/components/LocalHumanHandoffPanel";
import { GeneratedPlayerAvatars } from "@/components/GeneratedPlayerAvatars";
import { TinestyPlayerAvatar } from "@/components/PlayerAvatar";
import { useReorderableTiles } from "@/components/useReorderableTiles";
import { generatePlayerIdentities } from "@/lib/playerIdentities";
import { requiresLocalHumanHandoff } from "@/lib/localHumanPlayers";
import {
  randomizedAiSeatConfigurations,
  reconcileAiSeatConfigurations,
} from "@/lib/aiRoster";
import {
  localCareerCompletionKey,
  localCareerSeatProfiles,
} from "@/lib/localCareer";
import {
  confirmRunDownFaceUp,
  createRunDownGame,
  currentRunDownPlayer,
  legalRunDownTileIds,
  mustPickUpRunDownPile,
  pickUpRunDownPile,
  playRunDownComputerAction,
  playRunDownTiles,
  runDownComputerActionKey,
  RUN_DOWN_RULES,
  runDownPlayerStage,
  validateRunDownGameState,
  type RunDownColor,
  type RunDownGameState,
  type RunDownPlayer,
  type RunDownTile,
} from "@/lib/runDown";

function runDownSaveStatus(game: RunDownGameState) {
  return game.status === "finished"
    ? ("completed" as const)
    : ("active" as const);
}

const TILE_COLORS: Record<RunDownColor, string> = {
  violet: "border-violet-300 bg-violet-700 text-white",
  cyan: "border-cyan-300 bg-cyan-700 text-white",
  amber: "border-amber-200 bg-amber-500 text-zinc-950",
  rose: "border-rose-300 bg-rose-700 text-white",
};

function RunDownTileFace({
  tile,
  compact = false,
}: {
  tile: RunDownTile;
  compact?: boolean;
}) {
  return (
    <span
      className={`tinesty-raised-tile grid aspect-square place-items-center rounded-xl border-2 font-black ${TILE_COLORS[tile.color]} ${compact ? "size-10 text-sm" : "size-14 text-xl sm:size-16"}`}
    >
      {tile.rank}
    </span>
  );
}

function TileBack({ compact = false }: { compact?: boolean }) {
  return (
    <span
      className={`tinesty-raised-tile grid aspect-square place-items-center rounded-xl border-2 border-violet-400 bg-gradient-to-br from-violet-900 to-zinc-950 font-black text-violet-200 ${compact ? "size-10 text-xs" : "size-14 sm:size-16"}`}
    >
      T
    </span>
  );
}

function RulesReference() {
  return (
    <div className="space-y-4 text-sm leading-6 text-zinc-300">
      <section>
        <h3 className="font-black text-white">Objective</h3>
        <p>
          Be the first player to legally play every tile from your hand, face-up
          reserve, and hidden reserve.
        </p>
      </section>
      <section>
        <h3 className="font-black text-white">Setup</h3>
        <p>
          Each player receives three hidden tiles and eight private tiles.
          Privately choose three of the eight to place face up; keep the other
          five in hand. All choices are revealed after everyone confirms.
        </p>
      </section>
      <section>
        <h3 className="font-black text-white">Playing</h3>
        <p>
          Play one or more matching values equal to or higher than the
          pile&apos;s top value. You must play when able. If no known tile is
          legal, pick up the pile. Draw back to five after the complete turn
          while the draw pile remains.
        </p>
      </section>
      <section>
        <h3 className="font-black text-white">Special values</h3>
        <p>
          A 2 is always legal, resets the required value, and gives another
          play. A 10 is always legal, clears the pile, and gives another play.
          Four consecutive matching values also clear the pile and give another
          play.
        </p>
      </section>
      <section>
        <h3 className="font-black text-white">Final stages</h3>
        <p>
          After the draw pile is empty and your hand is gone, play your face-up
          tiles. Then select hidden tiles one at a time. An illegal hidden
          reveal joins the pile in your hand. The first player to eliminate
          every tile wins immediately.
        </p>
      </section>
      <p className="rounded-xl bg-violet-400/10 p-3 text-xs text-violet-200 ring-1 ring-violet-500/30">
        Local engine rules {RUN_DOWN_RULES.version}. This preview supports
        offline computer players and private pass-around play.
      </p>
    </div>
  );
}

function PlayerSummary({
  player,
  active,
}: {
  player: RunDownPlayer;
  active: boolean;
}) {
  return (
    <article
      className={`rounded-xl p-3 ring-1 ${active ? "bg-violet-950/65 ring-violet-500" : "bg-zinc-900 ring-zinc-800"}`}
    >
      <div className="flex items-center gap-2">
        <TinestyPlayerAvatar
          playerName={player.name}
          opponentId={player.kind === "computer" ? player.aiOpponentId : null}
          avatarId={player.avatarId}
          avatarBackground={player.avatarBackground}
          className="size-10"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-black text-zinc-200">
            {player.name}
          </p>
          <span className="text-[10px] uppercase tracking-wide text-zinc-500">
            {player.kind === "computer" ? "Computer" : "Human"}
          </span>
        </div>
      </div>
      <div className="mt-2 flex items-center gap-2 text-xs text-zinc-400">
        <span>
          Hand <b className="text-white">{player.hand.length}</b>
        </span>
        <span>
          Hidden <b className="text-white">{player.faceDown.length}</b>
        </span>
      </div>
      {player.kind === "computer" && (
        <AiOpponentBadge
          opponentId={player.aiOpponentId}
          difficulty={player.aiDifficulty}
          className="mt-2"
        />
      )}
      {player.faceUp.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {player.faceUp.map((tile) => (
            <RunDownTileFace key={tile.id} tile={tile} compact />
          ))}
        </div>
      )}
    </article>
  );
}

function SetupSelection({
  game,
  requireHandoff,
  onConfirm,
}: {
  game: RunDownGameState;
  requireHandoff: boolean;
  onConfirm: (playerId: string, tileIds: string[]) => void;
}) {
  const player = game.players.find(
    (candidate) => candidate.kind === "human" && !candidate.setupConfirmed,
  )!;
  const [ready, setReady] = useState(!requireHandoff);
  const [selected, setSelected] = useState<string[]>([]);

  if (!ready) {
    return (
      <LocalHumanHandoffPanel
        eyebrow="Private setup"
        playerName={player.name}
        avatarId={player.avatarId}
        avatarBackground={player.avatarBackground}
        description={`Only ${player.name} should see the next screen.`}
        onConfirm={() => setReady(true)}
      />
    );
  }

  return (
    <section className="rounded-2xl bg-zinc-900 p-4 ring-1 ring-zinc-800">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-violet-300">
        {player.name}&apos;s private setup
      </p>
      <h2 className="mt-1 text-xl font-black text-white">
        Choose three face-up tiles
      </h2>
      <p className="mt-1 text-sm text-zinc-400">
        The five unselected tiles become your starting hand.
      </p>
      <div className="mt-5 grid grid-cols-4 gap-3 sm:grid-cols-8">
        {player.setupCards.map((tile) => {
          const chosen = selected.includes(tile.id);
          return (
            <button
              key={tile.id}
              type="button"
              aria-pressed={chosen}
              data-selected={chosen}
              onClick={() =>
                setSelected((current) =>
                  chosen
                    ? current.filter((id) => id !== tile.id)
                    : current.length < 3
                      ? [...current, tile.id]
                      : current,
                )
              }
              className="tinesty-tile-button p-0"
            >
              <RunDownTileFace tile={tile} />
            </button>
          );
        })}
      </div>
      <button
        type="button"
        disabled={selected.length !== 3}
        onClick={() => onConfirm(player.id, selected)}
        className="mt-5 w-full rounded-xl bg-emerald-600 px-4 py-3 font-black text-white disabled:opacity-35"
      >
        Confirm these three
      </button>
    </section>
  );
}

export function RunDownGame() {
  const { aiAnimationSpeed } = useAppState();
  const [playerCount, setPlayerCount] = useState(2);
  const [humanCount, setHumanCount] = useState(1);
  const [aiPlayers, setAiPlayers] = useState(() =>
    randomizedAiSeatConfigurations(4),
  );
  const [humanIdentities, setHumanIdentities] = useState(() =>
    generatePlayerIdentities(4, () => 0),
  );
  const names = humanIdentities.map(({ displayName }) => displayName);
  const [game, setGame] = useState<RunDownGameState | null>(null);
  const [readyTurn, setReadyTurn] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const {
    activeLocalPlayer,
    localProfiles,
    savedGame,
    ready: saveReady,
    error: saveError,
  } = useLocalGameSession({
    gameId: "run-down",
    rulesVersion: RUN_DOWN_RULES.version,
    game,
    validate: validateRunDownGameState,
    status: runDownSaveStatus,
    progressLabel: game ? `Turn ${game.turnNumber}` : undefined,
  });

  const activePlayer =
    game?.status === "playing" ? currentRunDownPlayer(game) : null;
  const humanPlayers =
    game?.players.filter((player) => player.kind === "human").length ?? 0;
  const handoffRequired = Boolean(
    game &&
    requiresLocalHumanHandoff({
      humanPlayerCount: humanPlayers,
      activePlayerIsHuman: activePlayer?.kind === "human",
      acknowledged: readyTurn === game.turnNumber,
    }),
  );
  const stage =
    game && activePlayer
      ? runDownPlayerStage(activePlayer, game.drawPile.length)
      : null;
  const { orderedTiles: orderedHandTiles, containerRef: handOrderRef, dragPropsFor: handDragPropsFor, consumeReorderClick: consumeHandReorderClick } =
    useReorderableTiles(
      `${game?.rulesVersion ?? "run-down"}:${activePlayer?.id ?? "none"}`,
      activePlayer?.hand ?? [],
    );
  const legalIds = useMemo(
    () =>
      game && activePlayer ? legalRunDownTileIds(game, activePlayer.id) : [],
    [game, activePlayer],
  );
  const mustPickUp = Boolean(
    game && activePlayer && mustPickUpRunDownPile(game, activePlayer.id),
  );
  const computerPlayers = reconcileAiSeatConfigurations(
    aiPlayers,
    playerCount - humanCount,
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
          gameId: "run-down",
          completionKey: localCareerCompletionKey("run-down", game),
          won,
          ...(won
            ? {
                personalBest: {
                  label: "Fastest finish",
                  value: game.turnNumber,
                  unit: "turns",
                  direction: "min" as const,
                },
                achievementIds: ["run-down:empty-reserve"],
              }
            : {}),
          opponentIds: computers.map(({ aiOpponentId }) => aiOpponentId!),
          defeatedOpponentIds: won
            ? computers.map(({ aiOpponentId }) => aiOpponentId!)
            : [],
        },
      };
    });
  }, [activeLocalPlayer.id, game, localProfiles]);
  useLocalCareerResults(careerResults);

  const performComputerTurn = useCallback(() => {
    setSelected([]);
    setGame((current) =>
      current ? playRunDownComputerAction(current) : current,
    );
  }, []);
  const advanceComputer = useAiTurnAdvance({
    enabled: Boolean(
      game?.status === "playing" && activePlayer?.kind === "computer",
    ),
    turnKey: game ? runDownComputerActionKey(game) : "",
    delayMs: aiPresentationDelay(aiAnimationSpeed),
    onAdvance: performComputerTurn,
  });

  const startGame = (replaceCompleted = false) => {
    if (
      !replaceCompleted &&
      saveReady &&
      savedGame &&
      savedGame.status !== "finished" &&
      !window.confirm(
        "Start a new game and replace the saved Run Down session?",
      )
    )
      return;
    setSelected([]);
    setReadyTurn(0);
    setGame(
      createRunDownGame({
        playerCount,
        humanPlayerCount: humanCount,
        humanPlayerNames: names.slice(0, humanCount),
        humanPlayerIdentities: humanIdentities.slice(0, humanCount),
        aiPlayers: computerPlayers,
      }),
    );
  };

  const toggleTile = (tile: RunDownTile) => {
    if (!legalIds.includes(tile.id)) return;
    if (stage === "face-down") {
      setSelected([tile.id]);
      return;
    }
    setSelected((current) => {
      const chosen = current.includes(tile.id);
      if (chosen) return current.filter((id) => id !== tile.id);
      const available = activePlayer
        ? [...activePlayer.hand, ...activePlayer.faceUp]
        : [];
      const selectedRank = available.find(
        (candidate) => candidate.id === current[0],
      )?.rank;
      return selectedRank && selectedRank !== tile.rank
        ? [tile.id]
        : [...current, tile.id];
    });
  };

  const playSelected = () => {
    if (!game || !activePlayer || selected.length === 0) return;
    setGame(playRunDownTiles(game, activePlayer.id, selected));
    setSelected([]);
  };

  if (!game) {
    return (
      <main className="mx-auto min-h-dvh w-full max-w-3xl px-4 pb-[var(--tinesty-navigation-offset)] pt-[max(1rem,env(safe-area-inset-top))]">
        <header className="rounded-3xl border border-violet-700/50 bg-gradient-to-br from-violet-950/70 via-zinc-950 to-cyan-950/45 p-6">
          <p className="text-xs font-bold uppercase tracking-[0.24em] text-violet-300">
            Offline local preview
          </p>
          <h1 className="mt-2 text-3xl font-black text-white">Run Down</h1>
          <p className="mt-2 text-sm leading-6 text-zinc-300">
            Play matching number tiles, reset with 2s, clear with 10s, and be
            first to run down your entire reserve.
          </p>
        </header>
        <section className="mt-5 rounded-2xl bg-zinc-900 p-5 ring-1 ring-zinc-800">
          {!saveReady && (
            <p className="mb-4 rounded-xl bg-zinc-950 p-3 text-sm text-zinc-400">
              Checking for a saved game…
            </p>
          )}
          {saveReady && saveError && (
            <p
              role="alert"
              className="mb-4 rounded-xl bg-rose-950/70 p-3 text-sm text-rose-200 ring-1 ring-rose-800"
            >
              {saveError}
            </p>
          )}
          {saveReady && savedGame && !saveError && (
            <button
              type="button"
              onClick={() => {
                setSelected([]);
                setReadyTurn(0);
                setGame(savedGame);
              }}
              className="mb-5 w-full rounded-xl bg-cyan-700 px-4 py-3 font-black text-white"
            >
              {savedGame.status === "finished"
                ? "View last result"
                : `Resume turn ${savedGame.turnNumber}`}
            </button>
          )}
          <LocalSeatSetup
            totalOptions={[2, 3, 4]}
            totalPlayers={playerCount}
            humanPlayers={humanCount}
            onTotalPlayersChange={setPlayerCount}
            onHumanPlayersChange={setHumanCount}
          />
          <AiOpponentSetup
            configurations={computerPlayers}
            onChange={setAiPlayers}
          />
          <GeneratedPlayerAvatars
            count={humanCount}
            identities={humanIdentities}
            onChange={setHumanIdentities}
          />
          <button
            type="button"
            onClick={() => startGame()}
            className="mt-6 w-full rounded-xl bg-emerald-600 px-4 py-3 font-black text-white"
          >
            Start local game
          </button>
        </section>
        <CollapsiblePanel title="Rules and how to play" className="mt-4">
          <RulesReference />
        </CollapsiblePanel>
      </main>
    );
  }

  if (game.status === "setup") {
    return (
      <main className="mx-auto min-h-dvh w-full max-w-3xl px-4 pb-[var(--tinesty-navigation-offset)] pt-[max(1rem,env(safe-area-inset-top))]">
        <SetupSelection
          key={game.players.filter((player) => player.setupConfirmed).length}
          game={game}
          requireHandoff={requiresLocalHumanHandoff({
            humanPlayerCount: game.players.filter(
              (player) => player.kind === "human",
            ).length,
            activePlayerIsHuman: true,
            acknowledged: false,
          })}
          onConfirm={(playerId, tileIds) =>
            setGame(confirmRunDownFaceUp(game, playerId, tileIds))
          }
        />
        <LocalGameLeaveButton
          onLeave={() => setGame(null)}
          saveError={saveError}
          label="Leave setup"
        />
      </main>
    );
  }

  if (game.status === "finished") {
    return (
      <LocalGameResultPanel
        eyebrow="Game over"
        headline={game.message}
        tone="emerald"
        celebration
        actions={
          <LocalGameResultActions
            onRematch={() => startGame(true)}
            onChangeSetup={() => setGame(null)}
          />
        }
      >
        <ol className="mt-6 space-y-2 text-left">
          {game.results.map((result) => {
            const player = game.players.find(
              (candidate) => candidate.id === result.playerId,
            )!;
            return (
              <li
                key={result.playerId}
                className="flex items-center justify-between rounded-xl bg-zinc-950/55 px-4 py-3"
              >
                <span className="flex min-w-0 items-center gap-2 font-bold text-white">
                  <TinestyPlayerAvatar
                    playerName={result.playerName}
                    opponentId={
                      player.kind === "computer" ? player.aiOpponentId : null
                    }
                    avatarId={player.avatarId}
                    avatarBackground={player.avatarBackground}
                    className="size-10"
                  />
                  <span className="truncate">
                    {result.place}. {result.playerName}
                  </span>
                </span>
                <span className="text-sm text-zinc-400">
                  {result.remainingTiles} remaining
                </span>
              </li>
            );
          })}
        </ol>
      </LocalGameResultPanel>
    );
  }

  if (handoffRequired && activePlayer) {
    return (
      <main className="mx-auto grid min-h-dvh w-full max-w-xl place-items-center px-4 pb-[var(--tinesty-navigation-offset)] pt-[max(1rem,env(safe-area-inset-top))]">
        <LocalHumanHandoffPanel
          eyebrow={`Turn ${game.turnNumber}`}
          playerName={activePlayer.name}
          avatarId={activePlayer.avatarId}
          avatarBackground={activePlayer.avatarBackground}
          description="The next screen contains private tiles."
          onConfirm={() => setReadyTurn(game.turnNumber)}
        />
      </main>
    );
  }

  const playableTiles = activePlayer
    ? stage === "hand"
      ? orderedHandTiles
      : stage === "face-up"
        ? activePlayer.faceUp
        : activePlayer.faceDown
    : [];
  return (
    <main className="mx-auto min-h-dvh w-full max-w-4xl px-3 pb-[var(--tinesty-navigation-offset)] pt-[max(1rem,env(safe-area-inset-top))] sm:px-4">
      <header className="rounded-2xl bg-gradient-to-r from-violet-950/70 to-zinc-900 p-4 ring-1 ring-violet-800/60">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-violet-300">
              Turn {game.turnNumber}
            </p>
            <h1 className="mt-1 text-xl font-black text-white">
              {activePlayer?.name ?? "Run Down"}
            </h1>
          </div>
          <div className="text-right text-xs text-zinc-400">
            <p>
              Draw <b className="text-white">{game.drawPile.length}</b>
            </p>
            <p>
              Cleared <b className="text-white">{game.cleared.length}</b>
            </p>
          </div>
        </div>
        <p className="mt-2 text-sm text-zinc-300" aria-live="polite">
          {game.message}
        </p>
      </header>
      <section className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {game.players.map((player) => (
          <PlayerSummary
            key={player.id}
            player={player}
            active={player.id === activePlayer?.id}
          />
        ))}
      </section>
      <section className="mt-4 rounded-2xl bg-zinc-900/70 p-4 text-center ring-1 ring-zinc-800">
        <p className="text-xs font-bold uppercase tracking-wide text-zinc-500">
          Current pile · {game.pile.length} tiles
        </p>
        <div className="mt-3 flex min-h-16 items-center justify-center">
          {game.pile.length > 0 ? (
            <RunDownTileFace tile={game.pile[game.pile.length - 1]!} />
          ) : (
            <span className="text-sm text-zinc-600">
              Empty — any value may start
            </span>
          )}
        </div>
      </section>
      {activePlayer?.kind === "computer" ? (
        <AiTurnPanel
          className="mt-4 !rounded-2xl !p-6"
          playerName={activePlayer.name}
          opponentId={activePlayer.aiOpponentId}
          difficulty={activePlayer.aiDifficulty}
          description="The computer will choose automatically after the presentation delay."
          onPlayNow={advanceComputer}
        />
      ) : (
        activePlayer && (
          <section className="mt-4 rounded-2xl bg-zinc-900 p-4 ring-1 ring-zinc-800">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-cyan-300">
                  Your {stage}
                </p>
                <p className="mt-1 text-sm text-zinc-400">
                  {stage === "face-down"
                      ? "Choose one hidden tile. It will be revealed after commitment."
                      : mustPickUp
                        ? "No known tile can be played."
                        : "Select one or more matching highlighted tiles."}
                </p>
              </div>
              <span className="rounded-full bg-zinc-950 px-3 py-1 text-xs text-zinc-400">
                {playableTiles.length} tiles
              </span>
            </div>
            {stage === "hand" && <p className="mt-3 text-center text-xs font-semibold text-zinc-500">Drag tiles to arrange your hand.</p>}
            <div ref={stage === "hand" ? handOrderRef : undefined} className="mt-4 flex flex-wrap justify-center gap-3">
              {playableTiles.map((tile, index) => {
                const legal = legalIds.includes(tile.id);
                const chosen = selected.includes(tile.id);
                return (
                  <div
                    key={tile.id}
                    {...(stage === "hand" ? handDragPropsFor(tile.id, index) : {})}
                    className={stage === "hand" ? "tinesty-draggable-hand-tile grid justify-items-center gap-2" : "grid justify-items-center gap-2"}
                  >
                    <button
                      type="button"
                      aria-disabled={!legal}
                      aria-pressed={chosen}
                      data-selected={chosen}
                      data-playable={legal}
                      aria-label={
                        stage === "face-down"
                          ? "Hidden tile"
                          : `${tile.color} ${tile.rank}`
                      }
                      onClick={() => { if (legal && !consumeHandReorderClick(tile.id)) toggleTile(tile); }}
                      className={`tinesty-tile-button p-0 ${!legal ? "opacity-35 grayscale" : ""}`}
                    >
                      {stage === "face-down" ? (
                        <TileBack />
                      ) : (
                        <RunDownTileFace tile={tile} />
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
            {mustPickUp ? (
                <button
                  type="button"
                  onClick={() => {
                    setGame(pickUpRunDownPile(game, activePlayer.id));
                    setSelected([]);
                  }}
                  className="mt-5 w-full rounded-xl bg-rose-700 px-4 py-3 font-black text-white"
                >
                  Pick up pile
                </button>
              ) : (
                <button
                  type="button"
                  disabled={selected.length === 0}
                  onClick={playSelected}
                  className="mt-5 w-full rounded-xl bg-emerald-600 px-4 py-3 font-black text-white disabled:opacity-35"
                >
                  {stage === "face-down"
                    ? "Reveal and play"
                    : `Play ${selected.length || "selected"}`}
                </button>
              )}
          </section>
        )
      )}
      <CollapsiblePanel title="Rules and how to play" className="mt-4">
        <RulesReference />
      </CollapsiblePanel>
      <CollapsiblePanel
        title={`Turn history (${game.events.length})`}
        className="mt-3"
      >
        <ol className="space-y-2 text-sm text-zinc-400">
          {[...game.events].reverse().map((event, index) => (
            <li key={`${event.turn}-${index}`}>
              <b className="text-zinc-300">Turn {event.turn}:</b>{" "}
              {event.message}
            </li>
          ))}
        </ol>
      </CollapsiblePanel>
      {saveError && (
        <p
          role="alert"
          className="mt-4 rounded-xl bg-rose-950/70 p-3 text-sm text-rose-200 ring-1 ring-rose-800"
        >
          {saveError}
        </p>
      )}
      <LocalGameLeaveButton
        onLeave={() => setGame(null)}
        saveError={saveError}
        className="mt-4 w-full rounded-xl bg-zinc-900 px-4 py-3 text-sm font-bold text-zinc-400 ring-1 ring-zinc-800"
      />
    </main>
  );
}
