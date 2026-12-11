"use client";

import { useEffect, useMemo, useState } from "react";
import { useAppState } from "@/components/AppState";
import { CollapsiblePanel } from "@/components/CollapsiblePanel";
import { useLocalProfiles } from "@/components/LocalProfiles";
import { loadLocalGame, saveLocalGame } from "@/lib/localGameRepository";
import {
  confirmRunDownFaceUp,
  createRunDownGame,
  currentRunDownPlayer,
  legalRunDownTileIds,
  mustPickUpRunDownPile,
  pickUpRunDownPile,
  playRunDownComputerAction,
  playRunDownTiles,
  RUN_DOWN_RULES,
  runDownPlayerStage,
  validateRunDownGameState,
  type RunDownColor,
  type RunDownGameState,
  type RunDownPlayer,
  type RunDownTile,
} from "@/lib/runDown";

const PLAYER_NAMES = ["Fox", "Owl", "Bear", "Raccoon"] as const;

const TILE_COLORS: Record<RunDownColor, string> = {
  violet: "border-violet-300 bg-violet-700 text-white",
  cyan: "border-cyan-300 bg-cyan-700 text-white",
  amber: "border-amber-200 bg-amber-500 text-zinc-950",
  rose: "border-rose-300 bg-rose-700 text-white",
};

function RunDownTileFace({ tile, compact = false }: { tile: RunDownTile; compact?: boolean }) {
  return (
    <span className={`grid aspect-square place-items-center rounded-xl border-2 font-black shadow-md ${TILE_COLORS[tile.color]} ${compact ? "size-10 text-sm" : "size-14 text-xl sm:size-16"}`}>
      {tile.rank}
    </span>
  );
}

function TileBack({ compact = false }: { compact?: boolean }) {
  return <span className={`grid aspect-square place-items-center rounded-xl border-2 border-violet-400 bg-gradient-to-br from-violet-900 to-zinc-950 font-black text-violet-200 shadow-inner ${compact ? "size-10 text-xs" : "size-14 sm:size-16"}`}>T</span>;
}

function RulesReference() {
  return (
    <div className="space-y-4 text-sm leading-6 text-zinc-300">
      <section><h3 className="font-black text-white">Objective</h3><p>Be the first player to legally play every tile from your hand, face-up reserve, and hidden reserve.</p></section>
      <section><h3 className="font-black text-white">Setup</h3><p>Each player receives three hidden tiles and eight private tiles. Privately choose three of the eight to place face up; keep the other five in hand. All choices are revealed after everyone confirms.</p></section>
      <section><h3 className="font-black text-white">Playing</h3><p>Play one or more matching values equal to or higher than the pile&apos;s top value. You must play when able. If no known tile is legal, pick up the pile. Draw back to five after the complete turn while the draw pile remains.</p></section>
      <section><h3 className="font-black text-white">Special values</h3><p>A 2 is always legal, resets the required value, and gives another play. A 10 is always legal, clears the pile, and gives another play. Four consecutive matching values also clear the pile and give another play.</p></section>
      <section><h3 className="font-black text-white">Final stages</h3><p>After the draw pile is empty and your hand is gone, play your face-up tiles. Then select hidden tiles one at a time. An illegal hidden reveal joins the pile in your hand. The first player to eliminate every tile wins immediately.</p></section>
      <p className="rounded-xl bg-violet-400/10 p-3 text-xs text-violet-200 ring-1 ring-violet-500/30">Local engine rules {RUN_DOWN_RULES.version}. This preview supports offline computer players and private pass-around play.</p>
    </div>
  );
}

function PlayerSummary({ player, active }: { player: RunDownPlayer; active: boolean }) {
  return (
    <article className={`rounded-xl p-3 ring-1 ${active ? "bg-violet-950/65 ring-violet-500" : "bg-zinc-900 ring-zinc-800"}`}>
      <div className="flex items-center justify-between gap-3">
        <p className="truncate text-xs font-black text-zinc-200">{player.name}</p>
        <span className="text-[10px] uppercase tracking-wide text-zinc-500">{player.kind === "computer" ? "Computer" : "Human"}</span>
      </div>
      <div className="mt-2 flex items-center gap-2 text-xs text-zinc-400">
        <span>Hand <b className="text-white">{player.hand.length}</b></span>
        <span>Hidden <b className="text-white">{player.faceDown.length}</b></span>
      </div>
      {player.faceUp.length > 0 && <div className="mt-2 flex flex-wrap gap-1">{player.faceUp.map((tile) => <RunDownTileFace key={tile.id} tile={tile} compact />)}</div>}
    </article>
  );
}

function SetupSelection({ game, onConfirm }: { game: RunDownGameState; onConfirm: (playerId: string, tileIds: string[]) => void }) {
  const player = game.players.find((candidate) => candidate.kind === "human" && !candidate.setupConfirmed)!;
  const [ready, setReady] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);

  if (!ready) {
    return (
      <section className="rounded-2xl bg-zinc-900 p-6 text-center ring-1 ring-zinc-800">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-violet-300">Private setup</p>
        <h2 className="mt-2 text-2xl font-black text-white">Pass to {player.name}</h2>
        <p className="mt-2 text-sm text-zinc-400">Only {player.name} should see the next screen.</p>
        <button type="button" onClick={() => setReady(true)} className="mt-5 w-full rounded-xl bg-violet-600 px-4 py-3 font-black text-white">I&apos;m {player.name}</button>
      </section>
    );
  }

  return (
    <section className="rounded-2xl bg-zinc-900 p-4 ring-1 ring-zinc-800">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-violet-300">{player.name}&apos;s private setup</p>
      <h2 className="mt-1 text-xl font-black text-white">Choose three face-up tiles</h2>
      <p className="mt-1 text-sm text-zinc-400">The five unselected tiles become your starting hand.</p>
      <div className="mt-5 grid grid-cols-4 gap-3 sm:grid-cols-8">
        {player.setupCards.map((tile) => {
          const chosen = selected.includes(tile.id);
          return <button key={tile.id} type="button" aria-pressed={chosen} onClick={() => setSelected((current) => chosen ? current.filter((id) => id !== tile.id) : current.length < 3 ? [...current, tile.id] : current)} className={`rounded-xl p-1 transition ${chosen ? "scale-105 ring-4 ring-emerald-400" : "ring-1 ring-zinc-700"}`}><RunDownTileFace tile={tile} /></button>;
        })}
      </div>
      <button type="button" disabled={selected.length !== 3} onClick={() => onConfirm(player.id, selected)} className="mt-5 w-full rounded-xl bg-emerald-600 px-4 py-3 font-black text-white disabled:opacity-35">Confirm these three</button>
    </section>
  );
}

export function RunDownGame() {
  const { aiAnimationSpeed } = useAppState();
  const { activePlayer: localPlayer } = useLocalProfiles();
  const [playerCount, setPlayerCount] = useState(2);
  const [humanCount, setHumanCount] = useState(1);
  const [names, setNames] = useState<string[]>([...PLAYER_NAMES]);
  const [game, setGame] = useState<RunDownGameState | null>(null);
  const [savedGame, setSavedGame] = useState<RunDownGameState | null>(null);
  const [loadedSaveId, setLoadedSaveId] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [readyTurn, setReadyTurn] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const saveId = `run-down:${localPlayer.id}`;
  const saveReady = loadedSaveId === saveId;

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve()
      .then(() => loadLocalGame(saveId, validateRunDownGameState))
      .then((save) => {
        if (!cancelled) {
          setSavedGame(save?.state ?? null);
          setSaveError(null);
          setLoadedSaveId(saveId);
        }
      })
      .catch((error) => {
        console.error("Unable to load Run Down game", error);
        if (!cancelled) {
          setSavedGame(null);
          setSaveError("The saved Run Down game needs recovery. It was preserved and will not be overwritten.");
          setLoadedSaveId(saveId);
        }
      });
    return () => { cancelled = true; };
  }, [saveId]);

  useEffect(() => {
    if (!saveReady || saveError || !game) return;
    let cancelled = false;
    void saveLocalGame({
      id: saveId,
      gameId: "run-down",
      profileId: localPlayer.id === "guest" ? null : localPlayer.id,
      rulesVersion: RUN_DOWN_RULES.version,
      status: game.status === "finished" ? "completed" : "active",
      state: game,
    }).then(() => {
      if (!cancelled) setSavedGame(game);
    }).catch((error) => {
      console.error("Unable to save Run Down game", error);
      if (!cancelled) setSaveError("Run Down could not save this game. Play can continue, but do not close the app if you want to keep this session.");
    });
    return () => { cancelled = true; };
  }, [game, localPlayer.id, saveError, saveId, saveReady]);

  const activePlayer = game?.status === "playing" ? currentRunDownPlayer(game) : null;
  const humanPlayers = game?.players.filter((player) => player.kind === "human").length ?? 0;
  const handoffRequired = Boolean(game && activePlayer?.kind === "human" && humanPlayers > 1 && readyTurn !== game.turnNumber);
  const stage = game && activePlayer ? runDownPlayerStage(activePlayer, game.drawPile.length) : null;
  const legalIds = useMemo(() => game && activePlayer ? legalRunDownTileIds(game, activePlayer.id) : [], [game, activePlayer]);
  const mustPickUp = Boolean(game && activePlayer && mustPickUpRunDownPile(game, activePlayer.id));

  useEffect(() => {
    if (!game || game.status !== "playing" || activePlayer?.kind !== "computer") return;
    const delays = { 1: 900, 2: 500, 4: 250, instant: 0 } as const;
    const timer = window.setTimeout(() => {
      setSelected([]);
      setGame((current) => current ? playRunDownComputerAction(current) : current);
    }, delays[aiAnimationSpeed]);
    return () => window.clearTimeout(timer);
  }, [activePlayer?.id, activePlayer?.kind, aiAnimationSpeed, game]);

  const startGame = () => {
    if (saveReady && savedGame && savedGame.status !== "finished" && !window.confirm("Start a new game and replace the saved Run Down session?")) return;
    setSelected([]);
    setReadyTurn(0);
    setGame(createRunDownGame({
      playerCount,
      humanPlayerCount: humanCount,
      humanPlayerNames: [localPlayer.displayName, ...names.slice(1, humanCount)],
    }));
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
      const available = activePlayer ? [...activePlayer.hand, ...activePlayer.faceUp] : [];
      const selectedRank = available.find((candidate) => candidate.id === current[0])?.rank;
      return selectedRank && selectedRank !== tile.rank ? [tile.id] : [...current, tile.id];
    });
  };

  const playSelected = () => {
    if (!game || !activePlayer || selected.length === 0) return;
    setGame(playRunDownTiles(game, activePlayer.id, selected));
    setSelected([]);
  };

  if (!game) {
    return (
      <main className="mx-auto min-h-dvh w-full max-w-3xl px-4 pb-20 pt-[calc(max(1rem,env(safe-area-inset-top))+5.5rem)]">
        <header className="rounded-3xl border border-violet-700/50 bg-gradient-to-br from-violet-950/70 via-zinc-950 to-cyan-950/45 p-6">
          <p className="text-xs font-bold uppercase tracking-[0.24em] text-violet-300">Offline local preview</p>
          <h1 className="mt-2 text-3xl font-black text-white">Run Down</h1>
          <p className="mt-2 text-sm leading-6 text-zinc-300">Play matching number tiles, reset with 2s, clear with 10s, and be first to run down your entire reserve.</p>
        </header>
        <section className="mt-5 rounded-2xl bg-zinc-900 p-5 ring-1 ring-zinc-800">
          {!saveReady && <p className="mb-4 rounded-xl bg-zinc-950 p-3 text-sm text-zinc-400">Checking for a saved game…</p>}
          {saveReady && saveError && <p role="alert" className="mb-4 rounded-xl bg-rose-950/70 p-3 text-sm text-rose-200 ring-1 ring-rose-800">{saveError}</p>}
          {saveReady && savedGame && !saveError && <button type="button" onClick={() => { setSelected([]); setReadyTurn(0); setGame(savedGame); }} className="mb-5 w-full rounded-xl bg-cyan-700 px-4 py-3 font-black text-white">{savedGame.status === "finished" ? "View last result" : `Resume turn ${savedGame.turnNumber}`}</button>}
          <fieldset><legend className="text-sm font-bold text-zinc-300">Players</legend><div className="mt-2 grid grid-cols-3 gap-2">{[2, 3, 4].map((count) => <button key={count} type="button" onClick={() => { setPlayerCount(count); setHumanCount((current) => Math.min(current, count)); }} aria-pressed={playerCount === count} className={`rounded-xl px-3 py-3 font-black ${playerCount === count ? "bg-violet-600 text-white" : "bg-zinc-950 text-zinc-400 ring-1 ring-zinc-700"}`}>{count}</button>)}</div></fieldset>
          <fieldset className="mt-5"><legend className="text-sm font-bold text-zinc-300">Human players</legend><div className="mt-2 grid grid-cols-4 gap-2">{Array.from({ length: playerCount }, (_, index) => index + 1).map((count) => <button key={count} type="button" onClick={() => setHumanCount(count)} aria-pressed={humanCount === count} className={`rounded-xl px-2 py-3 font-black ${humanCount === count ? "bg-cyan-600 text-white" : "bg-zinc-950 text-zinc-400 ring-1 ring-zinc-700"}`}>{count}</button>)}</div></fieldset>
          {humanCount > 1 && <fieldset className="mt-5"><legend className="text-sm font-bold text-zinc-300">Pass-around names</legend><div className="mt-2 grid grid-cols-2 gap-2">{Array.from({ length: humanCount }, (_, index) => <label key={index} className="text-xs text-zinc-400">Player {index + 1}<select value={names[index]} onChange={(event) => setNames((current) => current.map((name, nameIndex) => nameIndex === index ? event.target.value : name))} className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-white">{PLAYER_NAMES.map((name) => <option key={name} disabled={names.some((chosen, nameIndex) => nameIndex !== index && nameIndex < humanCount && chosen === name)}>{name}</option>)}</select></label>)}</div></fieldset>}
          <button type="button" onClick={startGame} className="mt-6 w-full rounded-xl bg-emerald-600 px-4 py-3 font-black text-white">Start local game</button>
        </section>
        <CollapsiblePanel title="Rules and how to play" className="mt-4"><RulesReference /></CollapsiblePanel>
      </main>
    );
  }

  if (game.status === "setup") {
    return <main className="mx-auto min-h-dvh w-full max-w-3xl px-4 pb-20 pt-[calc(max(1rem,env(safe-area-inset-top))+5.5rem)]"><SetupSelection key={game.players.filter((player) => player.setupConfirmed).length} game={game} onConfirm={(playerId, tileIds) => setGame(confirmRunDownFaceUp(game, playerId, tileIds))} /><button type="button" onClick={() => setGame(null)} className="mt-4 w-full rounded-xl bg-zinc-900 px-4 py-3 text-sm font-bold text-zinc-300 ring-1 ring-zinc-700">Leave setup</button></main>;
  }

  if (game.status === "finished") {
    return <main className="mx-auto min-h-dvh w-full max-w-3xl px-4 pb-20 pt-[calc(max(1rem,env(safe-area-inset-top))+5.5rem)]"><section className="rounded-3xl bg-gradient-to-br from-emerald-900/70 to-violet-950/70 p-6 text-center ring-1 ring-emerald-500"><p className="text-xs font-bold uppercase tracking-[0.22em] text-emerald-200">Game over</p><h1 className="mt-2 text-3xl font-black text-white">{game.message}</h1><ol className="mt-6 space-y-2 text-left">{game.results.map((result) => <li key={result.playerId} className="flex items-center justify-between rounded-xl bg-zinc-950/55 px-4 py-3"><span className="font-bold text-white">{result.place}. {result.playerName}</span><span className="text-sm text-zinc-400">{result.remainingTiles} remaining</span></li>)}</ol><button type="button" onClick={() => setGame(null)} className="mt-6 w-full rounded-xl bg-violet-600 px-4 py-3 font-black text-white">New game</button></section></main>;
  }

  if (handoffRequired && activePlayer) {
    return <main className="mx-auto grid min-h-dvh w-full max-w-xl place-items-center px-4 pb-20 pt-[calc(max(1rem,env(safe-area-inset-top))+5.5rem)]"><section className="w-full rounded-3xl bg-zinc-900 p-7 text-center ring-1 ring-zinc-700"><p className="text-xs font-bold uppercase tracking-[0.22em] text-violet-300">Turn {game.turnNumber}</p><h1 className="mt-2 text-3xl font-black text-white">Pass to {activePlayer.name}</h1><p className="mt-2 text-sm text-zinc-400">The next screen contains private tiles.</p><button type="button" onClick={() => setReadyTurn(game.turnNumber)} className="mt-6 w-full rounded-xl bg-violet-600 px-4 py-3 font-black text-white">I&apos;m {activePlayer.name}</button></section></main>;
  }

  const playableTiles = activePlayer ? (stage === "hand" ? activePlayer.hand : stage === "face-up" ? activePlayer.faceUp : activePlayer.faceDown) : [];
  return (
    <main className="mx-auto min-h-dvh w-full max-w-4xl px-3 pb-20 pt-[calc(max(0.75rem,env(safe-area-inset-top))+5rem)] sm:px-4">
      <header className="rounded-2xl bg-gradient-to-r from-violet-950/70 to-zinc-900 p-4 ring-1 ring-violet-800/60">
        <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.2em] text-violet-300">Turn {game.turnNumber}</p><h1 className="mt-1 text-xl font-black text-white">{activePlayer?.name ?? "Run Down"}</h1></div><div className="text-right text-xs text-zinc-400"><p>Draw <b className="text-white">{game.drawPile.length}</b></p><p>Cleared <b className="text-white">{game.cleared.length}</b></p></div></div>
        <p className="mt-2 text-sm text-zinc-300" aria-live="polite">{game.message}</p>
      </header>
      <section className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">{game.players.map((player) => <PlayerSummary key={player.id} player={player} active={player.id === activePlayer?.id} />)}</section>
      <section className="mt-4 rounded-2xl bg-zinc-900/70 p-4 text-center ring-1 ring-zinc-800">
        <p className="text-xs font-bold uppercase tracking-wide text-zinc-500">Current pile · {game.pile.length} tiles</p>
        <div className="mt-3 flex min-h-16 items-center justify-center">{game.pile.length > 0 ? <RunDownTileFace tile={game.pile[game.pile.length - 1]!} /> : <span className="text-sm text-zinc-600">Empty — any value may start</span>}</div>
      </section>
      {activePlayer?.kind === "computer" ? <section className="mt-4 rounded-2xl bg-zinc-900 p-6 text-center ring-1 ring-zinc-800"><p className="font-bold text-zinc-200">{activePlayer.name} is choosing a play…</p></section> : activePlayer && <section className="mt-4 rounded-2xl bg-zinc-900 p-4 ring-1 ring-zinc-800"><div className="flex items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wide text-cyan-300">Your {stage}</p><p className="mt-1 text-sm text-zinc-400">{stage === "face-down" ? "Choose one hidden tile. It will be revealed after commitment." : mustPickUp ? "No known tile can be played." : "Select one or more matching highlighted tiles."}</p></div><span className="rounded-full bg-zinc-950 px-3 py-1 text-xs text-zinc-400">{playableTiles.length} tiles</span></div><div className="mt-4 flex flex-wrap justify-center gap-3">{playableTiles.map((tile) => { const legal = legalIds.includes(tile.id); const chosen = selected.includes(tile.id); return <button key={tile.id} type="button" disabled={!legal} aria-pressed={chosen} aria-label={stage === "face-down" ? "Hidden tile" : `${tile.color} ${tile.rank}`} onClick={() => toggleTile(tile)} className={`rounded-xl p-1 transition ${chosen ? "scale-110 ring-4 ring-emerald-400" : legal ? "ring-2 ring-amber-300" : "opacity-35 grayscale"}`}>{stage === "face-down" ? <TileBack /> : <RunDownTileFace tile={tile} />}</button>; })}</div>{mustPickUp ? <button type="button" onClick={() => { setGame(pickUpRunDownPile(game, activePlayer.id)); setSelected([]); }} className="mt-5 w-full rounded-xl bg-rose-700 px-4 py-3 font-black text-white">Pick up pile</button> : <button type="button" disabled={selected.length === 0} onClick={playSelected} className="mt-5 w-full rounded-xl bg-emerald-600 px-4 py-3 font-black text-white disabled:opacity-35">{stage === "face-down" ? "Reveal and play" : `Play ${selected.length || "selected"}`}</button>}</section>}
      <CollapsiblePanel title="Rules and how to play" className="mt-4"><RulesReference /></CollapsiblePanel>
      <CollapsiblePanel title={`Turn history (${game.events.length})`} className="mt-3"><ol className="space-y-2 text-sm text-zinc-400">{[...game.events].reverse().map((event, index) => <li key={`${event.turn}-${index}`}><b className="text-zinc-300">Turn {event.turn}:</b> {event.message}</li>)}</ol></CollapsiblePanel>
      {saveError && <p role="alert" className="mt-4 rounded-xl bg-rose-950/70 p-3 text-sm text-rose-200 ring-1 ring-rose-800">{saveError}</p>}
      <button type="button" onClick={() => { if (window.confirm(saveError ? "Leave this game? The latest progress could not be saved." : "Leave this game? You can resume it later.")) setGame(null); }} className="mt-4 w-full rounded-xl bg-zinc-900 px-4 py-3 text-sm font-bold text-zinc-400 ring-1 ring-zinc-800">Leave game</button>
    </main>
  );
}
