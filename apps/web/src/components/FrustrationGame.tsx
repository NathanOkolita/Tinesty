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
  commitFrustrationInitialStage,
  createFrustrationGame,
  currentFrustrationPlayer,
  discardFrustrationTile,
  drawFrustrationTile,
  extendFrustrationMeld,
  frustrationCurrentHandTileIds,
  FRUSTRATION_COLORS,
  FRUSTRATION_RULES,
  FRUSTRATION_STAGES,
  isFrustrationWild,
  placeFrustrationExtraMeld,
  playFrustrationComputerTurn,
  skipFrustrationInitialPlacement,
  startNextFrustrationRound,
  validateFrustrationGameState,
  type FrustrationColor,
  type FrustrationGameState,
  type FrustrationMeldInput,
  type FrustrationTile,
} from "@/lib/frustration";

function frustrationSaveStatus(game: FrustrationGameState) {
  return game.status === "game-finished"
    ? ("completed" as const)
    : ("active" as const);
}
const COLOR_CLASS: Record<FrustrationColor, string> = {
  violet: "border-violet-300 bg-violet-700 text-white",
  cyan: "border-cyan-300 bg-cyan-700 text-white",
  amber: "border-amber-200 bg-amber-500 text-zinc-950",
  rose: "border-rose-300 bg-rose-700 text-white",
};

function TileFace({
  tile,
  small = false,
}: {
  tile: FrustrationTile;
  small?: boolean;
}) {
  const style = tile.color
    ? COLOR_CLASS[tile.color]
    : "border-fuchsia-200 bg-gradient-to-br from-fuchsia-700 to-violet-950 text-white";
  return (
    <span
      className={`tinesty-raised-tile grid aspect-square place-items-center rounded-xl border-2 font-black ${style} ${small ? "size-9 text-xs" : "size-14 text-lg sm:size-16"}`}
    >
      {tile.rank === "JOKER" ? "★" : tile.rank}
    </span>
  );
}

function stageLabel(stage: number): string {
  return FRUSTRATION_STAGES[stage]!.map(
    ({ kind, minimum }) => `${kind === "set" ? "set" : "run"} of ${minimum}`,
  ).join(" + ");
}

function RulesReference() {
  return (
    <div className="space-y-3 text-sm leading-6 text-zinc-300">
      <p>
        <b className="text-white">Goal:</b> complete stages 1–9 in order and
        finish stage 9 by going out with the strictly lowest cumulative score.
      </p>
      <p>
        <b className="text-white">Turn:</b> before drawing, optionally place the
        entire current stage from the starting hand. Then draw exactly one tile.
        Qualified players may add new melds or extend table melds. The round
        ends when you legally play your final tile onto the table or discard it.
      </p>
      <p>
        <b className="text-white">Wilds:</b> aces and jokers are natural values
        during stage 1. During stages 2–9 they are wild, but every new
        combination needs a natural anchor and permanent represented
        value/color.
      </p>
      <p>
        <b className="text-white">Scoring:</b> 2–9 are 5 points, 10–K are 10,
        and aces/jokers are 20. Only tiles left in hand count.
      </p>
      <p className="rounded-xl bg-violet-400/10 p-3 text-xs text-violet-200 ring-1 ring-violet-500/30">
        Local rules {FRUSTRATION_RULES.version}. A depleted draw pile or a
        threefold repeated position ends and scores the round as a stalemate.
      </p>
    </div>
  );
}

export function FrustrationGame() {
  const { aiAnimationSpeed } = useAppState();
  const [playerCount, setPlayerCount] = useState(2);
  const [humanPlayerCount, setHumanPlayerCount] = useState(1);
  const [teamMode, setTeamMode] = useState(false);
  const [aiPlayers, setAiPlayers] = useState(() =>
    randomizedAiSeatConfigurations(4),
  );
  const [humanIdentities, setHumanIdentities] = useState(() =>
    generatePlayerIdentities(4, () => 0),
  );
  const names = humanIdentities.map(({ displayName }) => displayName);
  const [game, setGame] = useState<FrustrationGameState | null>(null);
  const [readyTurn, setReadyTurn] = useState(0);
  const [activeGroup, setActiveGroup] = useState(0);
  const [groups, setGroups] = useState<string[][]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [target, setTarget] = useState<"new-set" | "new-run" | string>(
    "new-set",
  );
  const [actionError, setActionError] = useState<string | null>(null);
  const {
    activeLocalPlayer,
    localProfiles,
    savedGame,
    ready: saveReady,
    error: saveError,
  } = useLocalGameSession({
    gameId: "frustration",
    rulesVersion: FRUSTRATION_RULES.version,
    game,
    validate: validateFrustrationGameState,
    status: frustrationSaveStatus,
    progressLabel: game
      ? `Round ${game.roundNumber} · Turn ${game.turnNumber}`
      : undefined,
  });

  const activePlayer =
    game?.status === "playing" ? currentFrustrationPlayer(game) : null;
  const { orderedTiles: orderedHandTiles, containerRef: handOrderRef, dragPropsFor: handDragPropsFor, consumeReorderClick: consumeHandReorderClick } =
    useReorderableTiles(
      `${game?.rulesVersion ?? "frustration"}:${game?.roundNumber ?? 0}:${activePlayer?.id ?? "none"}`,
      activePlayer?.hand ?? [],
    );
  const humanPlayerTotal =
    game?.players.filter((player) => player.kind === "human").length ?? 0;
  const handoffRequired = Boolean(
    game &&
    requiresLocalHumanHandoff({
      humanPlayerCount: humanPlayerTotal,
      activePlayerIsHuman: activePlayer?.kind === "human",
      acknowledged: readyTurn === game.turnNumber,
    }),
  );
  const selectedIds = useMemo(
    () => frustrationCurrentHandTileIds(activePlayer?.hand ?? [], selected),
    [activePlayer, selected],
  );
  const selectedTiles = useMemo(
    () => activePlayer?.hand.filter(({ id }) => selectedIds.includes(id)) ?? [],
    [activePlayer, selectedIds],
  );
  const computerPlayers = reconcileAiSeatConfigurations(
    aiPlayers,
    playerCount - humanPlayerCount,
  );
  const careerResults = useMemo(() => {
    if (!game || game.status !== "game-finished") return null;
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
          gameId: "frustration",
          completionKey: localCareerCompletionKey("frustration", game),
          won,
          personalBest: {
            label: "Lowest final score",
            value: player.score,
            unit: "points",
            direction: "min" as const,
          },
          achievementIds: won ? ["frustration:stage-nine"] : [],
          opponentIds: computers.map(({ aiOpponentId }) => aiOpponentId!),
          defeatedOpponentIds: won
            ? computers.map(({ aiOpponentId }) => aiOpponentId!)
            : [],
        },
      };
    });
  }, [activeLocalPlayer.id, game, localProfiles]);
  useLocalCareerResults(careerResults);

  const resetDraft = () => {
    setGroups([]);
    setSelected([]);
    setActiveGroup(0);
    setTarget("new-set");
    setActionError(null);
  };

  const start = (replaceCompleted = false) => {
    if (
      !replaceCompleted &&
      saveReady &&
      savedGame?.status === "playing" &&
      !window.confirm(
        "Start a new game and replace the saved Frustration session?",
      )
    )
      return;
    resetDraft();
    setReadyTurn(0);
    setGame(
      createFrustrationGame({
        playerCount,
        humanPlayerCount,
        humanPlayerNames: names.slice(0, humanPlayerCount),
        humanPlayerIdentities: humanIdentities.slice(0, humanPlayerCount),
        teamMode,
        aiPlayers: computerPlayers,
      }),
    );
  };

  const performComputerTurn = useCallback(() => {
    if (
      !game ||
      game.status !== "playing" ||
      currentFrustrationPlayer(game).kind !== "computer"
    )
      return;
    try {
      setGame(playFrustrationComputerTurn(game));
      setGroups([]);
      setSelected([]);
      setActiveGroup(0);
      setTarget("new-set");
      setActionError(null);
      setReadyTurn(0);
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : "The computer turn could not be completed.",
      );
    }
  }, [game]);
  const advanceComputer = useAiTurnAdvance({
    enabled: Boolean(
      game?.status === "playing" && activePlayer?.kind === "computer",
    ),
    turnKey:
      game && activePlayer
        ? `${game.rulesVersion}:${game.roundNumber}:${game.turnNumber}:${activePlayer.id}`
        : "",
    delayMs: aiPresentationDelay(aiAnimationSpeed),
    onAdvance: performComputerTurn,
  });

  const apply = (action: () => FrustrationGameState) => {
    try {
      const next = action();
      setGame(next);
      // A successful action may change the hand. Never carry tile IDs from
      // the previous hand snapshot into the next placement or discard.
      resetDraft();
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "That action is not valid.",
      );
    }
  };

  if (!game)
    return (
      <main className="mx-auto min-h-dvh w-full max-w-3xl px-4 pb-[var(--tinesty-navigation-offset)] pt-[max(1rem,env(safe-area-inset-top))]">
        <header className="rounded-3xl border border-fuchsia-700/50 bg-gradient-to-br from-fuchsia-950/70 via-zinc-950 to-violet-950/60 p-6">
          <p className="text-xs font-bold uppercase tracking-[0.24em] text-fuchsia-300">
            Pass-around engine preview
          </p>
          <h1 className="mt-2 text-3xl font-black text-white">Frustration</h1>
          <p className="mt-2 text-sm leading-6 text-zinc-300">
            Complete nine increasingly demanding sets and runs while keeping the
            lowest score.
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
                resetDraft();
                setReadyTurn(0);
                setGame(savedGame);
              }}
              className="mb-5 w-full rounded-xl bg-cyan-700 px-4 py-3 font-black text-white"
            >
              {savedGame.status === "game-finished"
                ? "View last result"
                : `Resume round ${savedGame.roundNumber}, turn ${savedGame.turnNumber}`}
            </button>
          )}
          <LocalSeatSetup
            totalOptions={[2, 3, 4]}
            totalPlayers={playerCount}
            humanPlayers={humanPlayerCount}
            onTotalPlayersChange={(count) => {
              setPlayerCount(count);
              if (count !== 4) setTeamMode(false);
            }}
            onHumanPlayersChange={setHumanPlayerCount}
            computerDescription="Remaining seats use deterministic computer opponents."
          />
          <AiOpponentSetup
            configurations={computerPlayers}
            onChange={setAiPlayers}
          />
          {playerCount === 4 && (
            <label className="mt-4 flex items-center justify-between rounded-xl bg-zinc-950 p-3 text-sm font-bold text-zinc-300">
              <span>Opposite-seat teams</span>
              <input
                type="checkbox"
                checked={teamMode}
                onChange={(event) => setTeamMode(event.target.checked)}
                className="size-5 accent-violet-500"
              />
            </label>
          )}
          <GeneratedPlayerAvatars
            count={humanPlayerCount}
            identities={humanIdentities}
            onChange={setHumanIdentities}
          />
          <button
            type="button"
            onClick={() => start()}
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

  if (game.status !== "playing")
    return (
      <LocalGameResultPanel
        eyebrow={
          game.status === "game-finished"
            ? "Game over"
            : `Round ${game.roundNumber} complete`
        }
        headline={game.message}
        tone="fuchsia"
        celebration={game.status === "game-finished"}
        actions={
          <>
            {game.status === "round-finished" && (
              <button
                type="button"
                onClick={() => {
                  resetDraft();
                  setReadyTurn(0);
                  setGame(startNextFrustrationRound(game));
                }}
                className="w-full rounded-xl bg-emerald-600 px-4 py-3 font-black text-white"
              >
                Deal next round
              </button>
            )}
            {game.status === "game-finished" && (
              <LocalGameResultActions
                onRematch={() => start(true)}
                onChangeSetup={() => setGame(null)}
              />
            )}
            {game.status !== "game-finished" && (
              <button
                type="button"
                onClick={() => setGame(null)}
                className="w-full rounded-xl bg-zinc-900 px-4 py-3 font-bold text-zinc-300"
              >
                Change setup
              </button>
            )}
          </>
        }
      >
        <div className="mt-5 space-y-2">
          {[...game.players]
            .sort((a, b) => a.score - b.score)
            .map((player) => (
              <div
                key={player.id}
                className="flex items-center justify-between gap-3 rounded-xl bg-zinc-950/55 px-4 py-3 text-sm"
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
                    {player.name} · Stage {player.stage}
                  </span>
                </span>
                <span className="shrink-0 text-zinc-300">
                  {player.score} points
                </span>
              </div>
            ))}
        </div>
      </LocalGameResultPanel>
    );

  if (activePlayer?.kind === "computer")
    return (
      <main className="mx-auto grid min-h-dvh w-full max-w-xl place-items-center px-4 pb-[var(--tinesty-navigation-offset)] pt-[max(1rem,env(safe-area-inset-top))]">
        <div className="w-full">
          <AiTurnPanel
            eyebrow={`Round ${game.roundNumber} · Turn ${game.turnNumber}`}
            playerName={activePlayer.name}
            opponentId={activePlayer.aiOpponentId}
            difficulty={activePlayer.aiDifficulty}
            description="The private hand stays hidden while the computer completes a legal turn."
            onPlayNow={advanceComputer}
          />
          {actionError && (
            <p
              role="alert"
              className="mt-4 rounded-xl bg-rose-950/70 p-3 text-sm text-rose-200"
            >
              {actionError}
            </p>
          )}
        </div>
      </main>
    );

  if (handoffRequired && activePlayer)
    return (
      <main className="mx-auto grid min-h-dvh w-full max-w-xl place-items-center px-4 pb-[var(--tinesty-navigation-offset)] pt-[max(1rem,env(safe-area-inset-top))]">
        <LocalHumanHandoffPanel
          eyebrow={`Round ${game.roundNumber} · Turn ${game.turnNumber}`}
          playerName={activePlayer.name}
          avatarId={activePlayer.avatarId}
          avatarBackground={activePlayer.avatarBackground}
          description="Only this player should see the private hand."
          accent="fuchsia"
          onConfirm={() => {
            resetDraft();
            setReadyTurn(game.turnNumber);
          }}
        />
      </main>
    );

  const requirements = FRUSTRATION_STAGES[activePlayer!.stage]!;
  return (
    <main className="mx-auto min-h-dvh w-full max-w-4xl px-3 pb-[var(--tinesty-navigation-offset)] pt-[max(1rem,env(safe-area-inset-top))] sm:px-4">
      <header className="rounded-2xl bg-gradient-to-r from-fuchsia-950/70 to-zinc-900 p-4 ring-1 ring-fuchsia-800/60">
        <div className="flex justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-fuchsia-300">
              Round {game.roundNumber} · Turn {game.turnNumber}
            </p>
            <h1 className="mt-1 text-xl font-black text-white">
              {activePlayer!.name} · Stage {activePlayer!.stage}
            </h1>
          </div>
          <div className="text-right text-xs text-zinc-400">
            <p>
              Score <b className="text-white">{activePlayer!.score}</b>
            </p>
            <p>
              Stock <b className="text-white">{game.stock.length}</b>
            </p>
          </div>
        </div>
        <p className="mt-2 text-sm text-zinc-300" aria-live="polite">
          {game.message}
        </p>
      </header>
      <section className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {game.players.map((player) => (
          <div
            key={player.id}
            className={`rounded-xl p-3 ring-1 ${player.id === activePlayer!.id ? "bg-violet-950/60 ring-violet-500" : "bg-zinc-900 ring-zinc-800"}`}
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
              <div className="min-w-0 flex-1">
                <div className="flex justify-between gap-2 text-xs">
                  <b className="truncate text-white">{player.name}</b>
                  <span className="shrink-0 text-zinc-500">
                    {player.hand.length} tiles
                  </span>
                </div>
                <p className="mt-1 text-xs text-zinc-400">
                  Stage {player.stage} · {player.score} pts
                  {player.teamId
                    ? ` · ${player.teamId === "team-1" ? "Team 1" : "Team 2"}`
                    : ""}
                </p>
              </div>
            </div>
            {player.kind === "computer" && (
              <AiOpponentBadge
                opponentId={player.aiOpponentId}
                difficulty={player.aiDifficulty}
                className="mt-2 max-w-full"
              />
            )}
          </div>
        ))}
      </section>
      <section className="mt-4 rounded-2xl bg-zinc-900/70 p-4 ring-1 ring-zinc-800">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-zinc-500">
              Discard · {game.discardPile.length}
            </p>
            <div className="mt-2">
              {game.discardPile.length ? (
                <TileFace
                  tile={game.discardPile[game.discardPile.length - 1]!}
                />
              ) : (
                <span className="text-sm text-zinc-600">Empty</span>
              )}
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs font-bold uppercase tracking-wide text-zinc-500">
              Current requirement
            </p>
            <p className="mt-2 max-w-52 text-sm font-bold text-white">
              {stageLabel(activePlayer!.stage)}
            </p>
          </div>
        </div>
        {game.melds.length > 0 && (
          <div className="mt-4 space-y-2 border-t border-zinc-800 pt-3">
            {game.melds.map((meld) => (
              <div
                key={meld.id}
                className="flex items-center justify-between gap-2 rounded-xl bg-zinc-950 p-2"
              >
                <span className="text-xs font-bold text-zinc-400">
                  {game.players.find(({ id }) => id === meld.ownerId)?.name} ·{" "}
                  {meld.kind}
                </span>
                <div className="flex flex-wrap justify-end gap-1">
                  {meld.tiles.map(({ tile, representedRank }, index) => (
                    <span
                      key={`${tile.id}-${index}`}
                      className="relative"
                      title={
                        tile.rank !== representedRank
                          ? `Acts as ${representedRank}`
                          : undefined
                      }
                    >
                      <TileFace tile={tile} small />
                      {tile.rank !== representedRank && (
                        <span className="absolute -bottom-1 -right-1 rounded bg-fuchsia-500 px-1 text-[9px] font-black leading-4 text-white ring-1 ring-white">
                          →{representedRank}
                        </span>
                      )}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
      <section className="mt-4 rounded-2xl bg-zinc-900 p-4 ring-1 ring-zinc-800">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-cyan-300">
              Private hand
            </p>
            <p className="mt-1 text-sm text-zinc-400">
              {game.phase === "initial"
                ? "Build the entire stage now, or draw without revealing it."
                : game.phase === "draw"
                  ? "Draw exactly one tile."
                  : activePlayer!.qualifiedThisRound
                    ? "Add to the table, or select one tile to discard."
                    : "Select one tile to discard."}
            </p>
          </div>
          <span className="rounded-full bg-zinc-950 px-3 py-1 text-xs text-zinc-400">
            {activePlayer!.hand.length}
          </span>
        </div>
        {game.phase === "initial" && (
          <div className="mt-3 flex flex-wrap gap-2">
            {requirements.map((requirement, index) => (
              <button
                key={index}
                type="button"
                onClick={() => setActiveGroup(index)}
                aria-pressed={activeGroup === index}
                className={`rounded-lg px-3 py-2 text-xs font-bold ${activeGroup === index ? "bg-fuchsia-600 text-white" : "bg-zinc-950 text-zinc-400 ring-1 ring-zinc-700"}`}
              >
                Group {index + 1}: {requirement.kind}{" "}
                {groups[index]?.length ?? 0}/{requirement.minimum}
              </button>
            ))}
          </div>
        )}
        {game.phase === "play" && activePlayer!.qualifiedThisRound && (
          <select
            value={target}
            onChange={(event) => setTarget(event.target.value)}
            className="mt-3 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
          >
            <option value="new-set">Create extra set</option>
            <option value="new-run">Create extra run</option>
            {game.melds.map((meld) => (
              <option key={meld.id} value={meld.id}>
                Extend{" "}
                {game.players.find(({ id }) => id === meld.ownerId)?.name}
                &apos;s {meld.kind} (
                {meld.tiles
                  .map(({ representedRank }) => representedRank)
                  .join("-")}
                )
              </option>
            ))}
          </select>
        )}
        <p className="mt-3 text-center text-xs font-semibold text-zinc-500">Drag tiles to arrange your hand.</p>
        <div ref={handOrderRef} className="mt-4 flex flex-wrap justify-center gap-3">
          {orderedHandTiles.map((tile, index) => {
            const inGroup = groups.findIndex((group) =>
              group?.includes(tile.id),
            );
            const chosen =
              game.phase === "initial"
                ? inGroup >= 0
                : selected.includes(tile.id);
            return (
              <div key={tile.id} {...handDragPropsFor(tile.id, index)} className="tinesty-draggable-hand-tile grid justify-items-center gap-2">
                <button
                  type="button"
                  aria-pressed={chosen}
                  data-selected={chosen}
                  onClick={() => {
                    if (consumeHandReorderClick(tile.id)) return;
                    if (game.phase === "initial")
                      setGroups((current) => {
                        const next = Array.from(
                          { length: requirements.length },
                          (_, groupIndex) => [...(current[groupIndex] ?? [])],
                        );
                        for (const group of next) {
                          const position = group.indexOf(tile.id);
                          if (position >= 0) group.splice(position, 1);
                        }
                        if (inGroup !== activeGroup)
                          next[activeGroup]!.push(tile.id);
                        return next;
                      });
                    else
                      setSelected((current) =>
                        current.includes(tile.id)
                          ? current.filter((id) => id !== tile.id)
                          : [...current, tile.id],
                      );
                  }}
                  className="tinesty-tile-button relative p-0"
                >
                  <TileFace tile={tile} />
                  {inGroup >= 0 && (
                    <span className="absolute -right-2 -top-2 grid size-6 place-items-center rounded-full bg-fuchsia-500 text-xs font-black text-white">
                      {inGroup + 1}
                    </span>
                  )}
                </button>
              </div>
            );
          })}
        </div>
        {(game.phase === "initial"
          ? activePlayer!.hand.some(
              (tile) => groups.some((group) => group?.includes(tile.id))
                && isFrustrationWild(tile, activePlayer!.stage),
            )
          : selectedTiles.some((tile) => isFrustrationWild(tile, activePlayer!.stage))) && (
          <p className="mt-3 rounded-lg bg-fuchsia-950/50 p-3 text-xs text-fuchsia-200 ring-1 ring-fuchsia-800/50">
            Wild values and colors will be assigned automatically from the selected set, run, or table meld.
          </p>
        )}
        {actionError && (
          <p
            role="alert"
            className="mt-3 rounded-lg bg-rose-950/70 p-3 text-sm text-rose-200"
          >
            {actionError}
          </p>
        )}
        {game.phase === "initial" && (
          <div className="mt-5 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() =>
                apply(() =>
                  skipFrustrationInitialPlacement(game, activePlayer!.id),
                )
              }
              className="rounded-xl bg-zinc-800 px-3 py-3 font-bold text-zinc-200"
            >
              Draw first
            </button>
            <button
              type="button"
              onClick={() =>
                apply(() =>
                  commitFrustrationInitialStage(
                    game,
                    activePlayer!.id,
                    requirements.map(
                      (requirement, index): FrustrationMeldInput => ({
                        kind: requirement.kind,
                        tileIds: groups[index] ?? [],
                      }),
                    ),
                  ),
                )
              }
              className="rounded-xl bg-emerald-600 px-3 py-3 font-black text-white"
            >
              Place full stage
            </button>
          </div>
        )}
        {game.phase === "draw" && (
          <div className="mt-5 grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={game.stock.length === 0 && game.discardPile.length <= 1}
              onClick={() =>
                apply(() =>
                  drawFrustrationTile(game, activePlayer!.id, "stock"),
                )
              }
              className="rounded-xl bg-violet-600 px-3 py-3 font-black text-white disabled:opacity-35"
            >
              Draw stock ({game.stock.length})
            </button>
            <button
              type="button"
              disabled={game.discardPile.length === 0}
              onClick={() =>
                apply(() =>
                  drawFrustrationTile(game, activePlayer!.id, "discard"),
                )
              }
              className="rounded-xl bg-cyan-700 px-3 py-3 font-black text-white disabled:opacity-35"
            >
              Take {game.discardPile.at(-1)?.rank ?? "discard"}
            </button>
          </div>
        )}
        {game.phase === "play" && (
          <div className="mt-5 grid grid-cols-2 gap-2">
            {activePlayer!.qualifiedThisRound && (
              <button
                type="button"
                disabled={selectedIds.length === 0}
                onClick={() =>
                  apply(() =>
                    target === "new-set" || target === "new-run"
                      ? placeFrustrationExtraMeld(game, activePlayer!.id, {
                          kind: target === "new-set" ? "set" : "run",
                          tileIds: selectedIds,
                        })
                      : extendFrustrationMeld(
                          game,
                          activePlayer!.id,
                          target,
                          selectedIds,
                        ),
                  )
                }
                className="rounded-xl bg-emerald-700 px-3 py-3 font-black text-white disabled:opacity-35"
              >
                Place selected
              </button>
            )}
            <button
              type="button"
              disabled={
                activePlayer!.hand.length === 1
                  ? false
                  : selectedIds.length !== 1
              }
              onClick={() =>
                apply(() =>
                  discardFrustrationTile(
                    game,
                    activePlayer!.id,
                    activePlayer!.hand.length === 1
                      ? activePlayer!.hand[0]!.id
                      : selectedIds[0]!,
                  ),
                )
              }
              className="rounded-xl bg-rose-700 px-3 py-3 font-black text-white disabled:opacity-35"
            >
              {activePlayer!.hand.length === 1
                ? "Discard last tile & finish"
                : "Discard selected"}
            </button>
          </div>
        )}
      </section>
      <CollapsiblePanel title="Rules and how to play" className="mt-4">
        <RulesReference />
      </CollapsiblePanel>
      <CollapsiblePanel
        title={`Turn history (${game.events.length})`}
        className="mt-3"
      >
        <ol className="space-y-2 text-sm text-zinc-400">
          {[...game.events].reverse().map((item, index) => (
            <li key={`${item.turn}-${index}`}>
              <b className="text-zinc-300">Turn {item.turn}:</b> {item.message}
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
