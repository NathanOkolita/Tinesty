"use client";

import { useEffect, useMemo, useState } from "react";
import { CollapsiblePanel } from "@/components/CollapsiblePanel";
import { useLocalGameSession } from "@/components/useLocalGameSession";
import {
  commitFrustrationInitialStage,
  createFrustrationGame,
  currentFrustrationPlayer,
  discardFrustrationTile,
  drawFrustrationTile,
  endFrustrationTurnWithLastTile,
  extendFrustrationMeld,
  FRUSTRATION_COLORS,
  FRUSTRATION_RANKS,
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
  type FrustrationNaturalRank,
  type FrustrationTile,
  type FrustrationWildAssignment,
} from "@/lib/frustration";

const PLAYER_NAMES = ["Fox", "Owl", "Bear", "Raccoon"] as const;

function frustrationSaveStatus(game: FrustrationGameState) {
  return game.status === "game-finished" ? "completed" as const : "active" as const;
}
const COLOR_CLASS: Record<FrustrationColor, string> = {
  violet: "border-violet-300 bg-violet-700 text-white",
  cyan: "border-cyan-300 bg-cyan-700 text-white",
  amber: "border-amber-200 bg-amber-500 text-zinc-950",
  rose: "border-rose-300 bg-rose-700 text-white",
};

function TileFace({ tile, small = false }: { tile: FrustrationTile; small?: boolean }) {
  const style = tile.color ? COLOR_CLASS[tile.color] : "border-fuchsia-200 bg-gradient-to-br from-fuchsia-700 to-violet-950 text-white";
  return <span className={`grid aspect-square place-items-center rounded-xl border-2 font-black shadow-md ${style} ${small ? "size-9 text-xs" : "size-14 text-lg sm:size-16"}`}>{tile.rank === "JOKER" ? "★" : tile.rank}</span>;
}

function stageLabel(stage: number): string {
  return FRUSTRATION_STAGES[stage]!.map(({ kind, minimum }) => `${kind === "set" ? "set" : "run"} of ${minimum}`).join(" + ");
}

function RulesReference() {
  return <div className="space-y-3 text-sm leading-6 text-zinc-300">
    <p><b className="text-white">Goal:</b> complete stages 1–9 in order and finish stage 9 by going out with the strictly lowest cumulative score.</p>
    <p><b className="text-white">Turn:</b> before drawing, optionally place the entire current stage from the starting hand. Then draw exactly one tile. Qualified players may add new melds or extend table melds. Discard one tile to end, unless exactly one tile remains.</p>
    <p><b className="text-white">Wilds:</b> aces and jokers are natural values during stage 1. During stages 2–9 they are wild, but every new combination needs a natural anchor and permanent represented value/color.</p>
    <p><b className="text-white">Scoring:</b> 2–9 are 5 points, 10–K are 10, and aces/jokers are 20. Only tiles left in hand count.</p>
    <p className="rounded-xl bg-violet-400/10 p-3 text-xs text-violet-200 ring-1 ring-violet-500/30">Local rules {FRUSTRATION_RULES.version}. Automatic stalemate settlement remains disabled until its deterministic rule is approved.</p>
  </div>;
}

type WildMap = Record<string, FrustrationWildAssignment>;

function WildControls({
  tile,
  value,
  onChange,
}: {
  tile: FrustrationTile;
  value: FrustrationWildAssignment;
  onChange: (value: FrustrationWildAssignment) => void;
}) {
  return <div className="flex items-center gap-2 rounded-lg bg-zinc-950 p-2 text-xs text-zinc-400">
    <TileFace tile={tile} small />
    <label>Acts as <select value={value.rank} onChange={(event) => onChange({ ...value, rank: event.target.value as FrustrationNaturalRank })} className="ml-1 rounded bg-zinc-800 px-2 py-1 text-white">{FRUSTRATION_RANKS.filter((rank) => rank !== "A").map((rank) => <option key={rank}>{rank}</option>)}</select></label>
    <label>Color <select value={value.color} onChange={(event) => onChange({ ...value, color: event.target.value as FrustrationColor })} className="ml-1 rounded bg-zinc-800 px-2 py-1 text-white">{FRUSTRATION_COLORS.map((color) => <option key={color}>{color}</option>)}</select></label>
  </div>;
}

export function FrustrationGame() {
  const [playerCount, setPlayerCount] = useState(2);
  const [humanPlayerCount, setHumanPlayerCount] = useState(1);
  const [teamMode, setTeamMode] = useState(false);
  const [names, setNames] = useState<string[]>([...PLAYER_NAMES]);
  const [game, setGame] = useState<FrustrationGameState | null>(null);
  const [readyTurn, setReadyTurn] = useState(0);
  const [activeGroup, setActiveGroup] = useState(0);
  const [groups, setGroups] = useState<string[][]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [wilds, setWilds] = useState<WildMap>({});
  const [target, setTarget] = useState<"new-set" | "new-run" | string>("new-set");
  const [actionError, setActionError] = useState<string | null>(null);
  const {
    activeLocalPlayer: localPlayer,
    savedGame,
    ready: saveReady,
    error: saveError,
  } = useLocalGameSession({
    gameId: "frustration",
    rulesVersion: FRUSTRATION_RULES.version,
    game,
    validate: validateFrustrationGameState,
    status: frustrationSaveStatus,
  });

  const activePlayer = game?.status === "playing" ? currentFrustrationPlayer(game) : null;
  const handoffRequired = Boolean(game && activePlayer?.kind === "human" && readyTurn !== game.turnNumber);
  const selectedTiles = useMemo(() => activePlayer?.hand.filter(({ id }) => selected.includes(id)) ?? [], [activePlayer, selected]);

  const resetDraft = () => {
    setGroups([]);
    setSelected([]);
    setWilds({});
    setActiveGroup(0);
    setTarget("new-set");
    setActionError(null);
  };

  const start = () => {
    if (saveReady && savedGame?.status === "playing" && !window.confirm("Start a new game and replace the saved Frustration session?")) return;
    resetDraft();
    setReadyTurn(0);
    setGame(createFrustrationGame({
      playerCount,
      humanPlayerCount,
      humanPlayerNames: [localPlayer.displayName, ...names.slice(1, humanPlayerCount)],
      teamMode,
    }));
  };

  useEffect(() => {
    if (!game || game.status !== "playing") return;
    const player = currentFrustrationPlayer(game);
    if (player.kind !== "computer") return;
    const timer = window.setTimeout(() => {
      try {
        const next = playFrustrationComputerTurn(game);
        setGame(next);
        setGroups([]);
        setSelected([]);
        setWilds({});
        setActiveGroup(0);
        setTarget("new-set");
        setActionError(null);
        setReadyTurn(0);
      } catch (error) {
        setActionError(error instanceof Error ? error.message : "The computer turn could not be completed.");
      }
    }, 900);
    return () => window.clearTimeout(timer);
  }, [game]);

  const apply = (action: () => FrustrationGameState) => {
    try {
      const next = action();
      setGame(next);
      setActionError(null);
      if (next.turnNumber !== game?.turnNumber || next.status !== "playing") resetDraft();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "That action is not valid.");
    }
  };

  if (!game) return <main className="mx-auto min-h-dvh w-full max-w-3xl px-4 pb-20 pt-[calc(max(1rem,env(safe-area-inset-top))+5.5rem)]">
    <header className="rounded-3xl border border-fuchsia-700/50 bg-gradient-to-br from-fuchsia-950/70 via-zinc-950 to-violet-950/60 p-6">
      <p className="text-xs font-bold uppercase tracking-[0.24em] text-fuchsia-300">Pass-around engine preview</p>
      <h1 className="mt-2 text-3xl font-black text-white">Frustration</h1>
      <p className="mt-2 text-sm leading-6 text-zinc-300">Complete nine increasingly demanding sets and runs while keeping the lowest score.</p>
    </header>
    <section className="mt-5 rounded-2xl bg-zinc-900 p-5 ring-1 ring-zinc-800">
      {!saveReady && <p className="mb-4 rounded-xl bg-zinc-950 p-3 text-sm text-zinc-400">Checking for a saved game…</p>}
      {saveReady && saveError && <p role="alert" className="mb-4 rounded-xl bg-rose-950/70 p-3 text-sm text-rose-200 ring-1 ring-rose-800">{saveError}</p>}
      {saveReady && savedGame && !saveError && <button type="button" onClick={() => { resetDraft(); setReadyTurn(0); setGame(savedGame); }} className="mb-5 w-full rounded-xl bg-cyan-700 px-4 py-3 font-black text-white">{savedGame.status === "game-finished" ? "View last result" : `Resume round ${savedGame.roundNumber}, turn ${savedGame.turnNumber}`}</button>}
      <fieldset><legend className="text-sm font-bold text-zinc-300">Players</legend><div className="mt-2 grid grid-cols-3 gap-2">{[2, 3, 4].map((count) => <button key={count} type="button" onClick={() => { setPlayerCount(count); setHumanPlayerCount((current) => Math.min(current, count)); if (count !== 4) setTeamMode(false); }} aria-pressed={playerCount === count} className={`rounded-xl px-3 py-3 font-black ${playerCount === count ? "bg-violet-600 text-white" : "bg-zinc-950 text-zinc-400 ring-1 ring-zinc-700"}`}>{count}</button>)}</div></fieldset>
      <fieldset className="mt-5"><legend className="text-sm font-bold text-zinc-300">Human players</legend><p className="mt-1 text-xs text-zinc-500">Remaining seats use deterministic computer opponents.</p><div className="mt-2 grid grid-cols-4 gap-2">{Array.from({ length: playerCount }, (_, index) => index + 1).map((count) => <button key={count} type="button" onClick={() => setHumanPlayerCount(count)} aria-pressed={humanPlayerCount === count} className={`rounded-xl px-3 py-3 font-black ${humanPlayerCount === count ? "bg-cyan-700 text-white" : "bg-zinc-950 text-zinc-400 ring-1 ring-zinc-700"}`}>{count}</button>)}</div></fieldset>
      {playerCount === 4 && <label className="mt-4 flex items-center justify-between rounded-xl bg-zinc-950 p-3 text-sm font-bold text-zinc-300"><span>Opposite-seat teams</span><input type="checkbox" checked={teamMode} onChange={(event) => setTeamMode(event.target.checked)} className="size-5 accent-violet-500" /></label>}
      <fieldset className="mt-5"><legend className="text-sm font-bold text-zinc-300">Human player names</legend><div className="mt-2 grid grid-cols-2 gap-2">{Array.from({ length: humanPlayerCount }, (_, index) => <label key={index} className="text-xs text-zinc-400">Seat {index + 1}<select value={index === 0 ? localPlayer.displayName : names[index]} disabled={index === 0} onChange={(event) => setNames((current) => current.map((name, item) => item === index ? event.target.value : name))} className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-white">{index === 0 ? <option>{localPlayer.displayName}</option> : PLAYER_NAMES.map((name) => <option key={name}>{name}</option>)}</select></label>)}</div></fieldset>
      <button type="button" onClick={start} className="mt-6 w-full rounded-xl bg-emerald-600 px-4 py-3 font-black text-white">Start local game</button>
    </section>
    <CollapsiblePanel title="Rules and how to play" className="mt-4"><RulesReference /></CollapsiblePanel>
  </main>;

  if (game.status !== "playing") return <main className="mx-auto min-h-dvh w-full max-w-2xl px-4 pb-20 pt-[calc(max(1rem,env(safe-area-inset-top))+5.5rem)]"><section className="rounded-3xl bg-gradient-to-br from-fuchsia-900/70 to-violet-950 p-6 text-center ring-1 ring-fuchsia-500"><p className="text-xs font-bold uppercase tracking-[0.2em] text-fuchsia-200">{game.status === "game-finished" ? "Game over" : `Round ${game.roundNumber} complete`}</p><h1 className="mt-2 text-3xl font-black text-white">{game.message}</h1><div className="mt-5 space-y-2">{[...game.players].sort((a, b) => a.score - b.score).map((player) => <div key={player.id} className="flex justify-between rounded-xl bg-zinc-950/55 px-4 py-3 text-sm"><span className="font-bold text-white">{player.name} · Stage {player.stage}</span><span className="text-zinc-300">{player.score} points</span></div>)}</div>{game.status === "round-finished" && <button type="button" onClick={() => { resetDraft(); setReadyTurn(0); setGame(startNextFrustrationRound(game)); }} className="mt-6 w-full rounded-xl bg-emerald-600 px-4 py-3 font-black text-white">Deal next round</button>}<button type="button" onClick={() => setGame(null)} className="mt-3 w-full rounded-xl bg-zinc-900 px-4 py-3 font-bold text-zinc-300">Game setup</button></section></main>;

  if (activePlayer?.kind === "computer") return <main className="mx-auto grid min-h-dvh w-full max-w-xl place-items-center px-4 pb-20 pt-[calc(max(1rem,env(safe-area-inset-top))+5.5rem)]"><section className="w-full rounded-3xl bg-zinc-900 p-7 text-center ring-1 ring-fuchsia-700"><p className="text-xs font-bold uppercase tracking-[0.22em] text-fuchsia-300">Round {game.roundNumber} · Turn {game.turnNumber}</p><h1 className="mt-2 text-3xl font-black text-white">{activePlayer.name} is playing</h1><p className="mt-2 text-sm text-zinc-400">The private hand stays hidden while the computer completes a legal turn.</p>{actionError && <p role="alert" className="mt-4 rounded-xl bg-rose-950/70 p-3 text-sm text-rose-200">{actionError}</p>}</section></main>;

  if (handoffRequired && activePlayer) return <main className="mx-auto grid min-h-dvh w-full max-w-xl place-items-center px-4 pb-20 pt-[calc(max(1rem,env(safe-area-inset-top))+5.5rem)]"><section className="w-full rounded-3xl bg-zinc-900 p-7 text-center ring-1 ring-zinc-700"><p className="text-xs font-bold uppercase tracking-[0.22em] text-fuchsia-300">Round {game.roundNumber} · Turn {game.turnNumber}</p><h1 className="mt-2 text-3xl font-black text-white">Pass to {activePlayer.name}</h1><p className="mt-2 text-sm text-zinc-400">Only this player should see the private hand.</p><button type="button" onClick={() => { resetDraft(); setReadyTurn(game.turnNumber); }} className="mt-6 w-full rounded-xl bg-violet-600 px-4 py-3 font-black text-white">I&apos;m {activePlayer.name}</button></section></main>;

  const requirements = FRUSTRATION_STAGES[activePlayer!.stage]!;
  const ensureWild = (tile: FrustrationTile) => wilds[tile.id] ?? { rank: "2", color: "violet" };
  const selectedWilds = selectedTiles.filter((tile) => isFrustrationWild(tile, activePlayer!.stage));
  return <main className="mx-auto min-h-dvh w-full max-w-4xl px-3 pb-20 pt-[calc(max(0.75rem,env(safe-area-inset-top))+5rem)] sm:px-4">
    <header className="rounded-2xl bg-gradient-to-r from-fuchsia-950/70 to-zinc-900 p-4 ring-1 ring-fuchsia-800/60"><div className="flex justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.2em] text-fuchsia-300">Round {game.roundNumber} · Turn {game.turnNumber}</p><h1 className="mt-1 text-xl font-black text-white">{activePlayer!.name} · Stage {activePlayer!.stage}</h1></div><div className="text-right text-xs text-zinc-400"><p>Score <b className="text-white">{activePlayer!.score}</b></p><p>Stock <b className="text-white">{game.stock.length}</b></p></div></div><p className="mt-2 text-sm text-zinc-300" aria-live="polite">{game.message}</p></header>
    <section className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">{game.players.map((player) => <div key={player.id} className={`rounded-xl p-3 ring-1 ${player.id === activePlayer!.id ? "bg-violet-950/60 ring-violet-500" : "bg-zinc-900 ring-zinc-800"}`}><div className="flex justify-between gap-2 text-xs"><b className="truncate text-white">{player.name}</b><span className="text-zinc-500">{player.hand.length} tiles</span></div><p className="mt-1 text-xs text-zinc-400">Stage {player.stage} · {player.score} pts{player.teamId ? ` · ${player.teamId === "team-1" ? "Team 1" : "Team 2"}` : ""}</p></div>)}</section>
    <section className="mt-4 rounded-2xl bg-zinc-900/70 p-4 ring-1 ring-zinc-800"><div className="flex items-center justify-between"><div><p className="text-xs font-bold uppercase tracking-wide text-zinc-500">Discard · {game.discardPile.length}</p><div className="mt-2">{game.discardPile.length ? <TileFace tile={game.discardPile[game.discardPile.length - 1]!} /> : <span className="text-sm text-zinc-600">Empty</span>}</div></div><div className="text-right"><p className="text-xs font-bold uppercase tracking-wide text-zinc-500">Current requirement</p><p className="mt-2 max-w-52 text-sm font-bold text-white">{stageLabel(activePlayer!.stage)}</p></div></div>{game.melds.length > 0 && <div className="mt-4 space-y-2 border-t border-zinc-800 pt-3">{game.melds.map((meld) => <div key={meld.id} className="flex items-center justify-between gap-2 rounded-xl bg-zinc-950 p-2"><span className="text-xs font-bold text-zinc-400">{game.players.find(({ id }) => id === meld.ownerId)?.name} · {meld.kind}</span><div className="flex flex-wrap justify-end gap-1">{meld.tiles.map(({ tile, representedRank }, index) => <span key={`${tile.id}-${index}`} title={tile.rank !== representedRank ? `Acts as ${representedRank}` : undefined}><TileFace tile={tile} small /></span>)}</div></div>)}</div>}</section>
    <section className="mt-4 rounded-2xl bg-zinc-900 p-4 ring-1 ring-zinc-800"><div className="flex items-center justify-between"><div><p className="text-xs font-bold uppercase tracking-wide text-cyan-300">Private hand</p><p className="mt-1 text-sm text-zinc-400">{game.phase === "initial" ? "Build the entire stage now, or draw without revealing it." : game.phase === "draw" ? "Draw exactly one tile." : activePlayer!.qualifiedThisRound ? "Add to the table, or select one tile to discard." : "Select one tile to discard."}</p></div><span className="rounded-full bg-zinc-950 px-3 py-1 text-xs text-zinc-400">{activePlayer!.hand.length}</span></div>
      {game.phase === "initial" && <div className="mt-3 flex flex-wrap gap-2">{requirements.map((requirement, index) => <button key={index} type="button" onClick={() => setActiveGroup(index)} aria-pressed={activeGroup === index} className={`rounded-lg px-3 py-2 text-xs font-bold ${activeGroup === index ? "bg-fuchsia-600 text-white" : "bg-zinc-950 text-zinc-400 ring-1 ring-zinc-700"}`}>Group {index + 1}: {requirement.kind} {groups[index]?.length ?? 0}/{requirement.minimum}</button>)}</div>}
      {game.phase === "play" && activePlayer!.qualifiedThisRound && <select value={target} onChange={(event) => setTarget(event.target.value)} className="mt-3 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"><option value="new-set">Create extra set</option><option value="new-run">Create extra run</option>{game.melds.map((meld) => <option key={meld.id} value={meld.id}>Extend {game.players.find(({ id }) => id === meld.ownerId)?.name}&apos;s {meld.kind} ({meld.tiles.map(({ representedRank }) => representedRank).join("-")})</option>)}</select>}
      <div className="mt-4 flex flex-wrap justify-center gap-3">{activePlayer!.hand.map((tile) => { const inGroup = groups.findIndex((group) => group?.includes(tile.id)); const chosen = game.phase === "initial" ? inGroup >= 0 : selected.includes(tile.id); return <button key={tile.id} type="button" aria-pressed={chosen} onClick={() => { if (game.phase === "initial") setGroups((current) => { const next = Array.from({ length: requirements.length }, (_, index) => [...(current[index] ?? [])]); for (const group of next) { const position = group.indexOf(tile.id); if (position >= 0) group.splice(position, 1); } if (inGroup !== activeGroup) next[activeGroup]!.push(tile.id); return next; }); else setSelected((current) => current.includes(tile.id) ? current.filter((id) => id !== tile.id) : [...current, tile.id]); }} className={`relative rounded-xl p-1 transition ${chosen ? "scale-105 ring-4 ring-emerald-400" : "ring-1 ring-zinc-700"}`}><TileFace tile={tile} />{inGroup >= 0 && <span className="absolute -right-2 -top-2 grid size-6 place-items-center rounded-full bg-fuchsia-500 text-xs font-black text-white">{inGroup + 1}</span>}</button>; })}</div>
      {(game.phase === "initial" ? activePlayer!.hand.filter((tile) => groups.some((group) => group?.includes(tile.id)) && isFrustrationWild(tile, activePlayer!.stage)) : selectedWilds).map((tile) => <div key={tile.id} className="mt-2"><WildControls tile={tile} value={ensureWild(tile)} onChange={(value) => setWilds((current) => ({ ...current, [tile.id]: value }))} /></div>)}
      {actionError && <p role="alert" className="mt-3 rounded-lg bg-rose-950/70 p-3 text-sm text-rose-200">{actionError}</p>}
      {game.phase === "initial" && <div className="mt-5 grid grid-cols-2 gap-2"><button type="button" onClick={() => apply(() => skipFrustrationInitialPlacement(game, activePlayer!.id))} className="rounded-xl bg-zinc-800 px-3 py-3 font-bold text-zinc-200">Draw first</button><button type="button" onClick={() => apply(() => commitFrustrationInitialStage(game, activePlayer!.id, requirements.map((requirement, index): FrustrationMeldInput => ({ kind: requirement.kind, tileIds: groups[index] ?? [], wildAssignments: wilds }))))} className="rounded-xl bg-emerald-600 px-3 py-3 font-black text-white">Place full stage</button></div>}
      {game.phase === "draw" && <div className="mt-5 grid grid-cols-2 gap-2"><button type="button" disabled={game.stock.length === 0 && game.discardPile.length <= 1} onClick={() => apply(() => drawFrustrationTile(game, activePlayer!.id, "stock"))} className="rounded-xl bg-violet-600 px-3 py-3 font-black text-white disabled:opacity-35">Draw stock ({game.stock.length})</button><button type="button" disabled={game.discardPile.length === 0} onClick={() => apply(() => drawFrustrationTile(game, activePlayer!.id, "discard"))} className="rounded-xl bg-cyan-700 px-3 py-3 font-black text-white disabled:opacity-35">Take {game.discardPile.at(-1)?.rank ?? "discard"}</button></div>}
      {game.phase === "play" && <div className="mt-5 grid grid-cols-2 gap-2">{activePlayer!.qualifiedThisRound && <button type="button" disabled={selected.length === 0} onClick={() => apply(() => target === "new-set" || target === "new-run" ? placeFrustrationExtraMeld(game, activePlayer!.id, { kind: target === "new-set" ? "set" : "run", tileIds: selected, wildAssignments: wilds }) : extendFrustrationMeld(game, activePlayer!.id, target, selected, wilds))} className="rounded-xl bg-emerald-700 px-3 py-3 font-black text-white disabled:opacity-35">Place selected</button>}{activePlayer!.hand.length === 1 ? <button type="button" onClick={() => apply(() => endFrustrationTurnWithLastTile(game, activePlayer!.id))} className="rounded-xl bg-zinc-700 px-3 py-3 font-black text-white">Retain last tile</button> : <button type="button" disabled={selected.length !== 1} onClick={() => apply(() => discardFrustrationTile(game, activePlayer!.id, selected[0]!))} className="rounded-xl bg-rose-700 px-3 py-3 font-black text-white disabled:opacity-35">Discard selected</button>}</div>}
    </section>
    <CollapsiblePanel title="Rules and how to play" className="mt-4"><RulesReference /></CollapsiblePanel>
    <CollapsiblePanel title={`Turn history (${game.events.length})`} className="mt-3"><ol className="space-y-2 text-sm text-zinc-400">{[...game.events].reverse().map((item, index) => <li key={`${item.turn}-${index}`}><b className="text-zinc-300">Turn {item.turn}:</b> {item.message}</li>)}</ol></CollapsiblePanel>
    {saveError && <p role="alert" className="mt-4 rounded-xl bg-rose-950/70 p-3 text-sm text-rose-200 ring-1 ring-rose-800">{saveError}</p>}
    <button type="button" onClick={() => { if (window.confirm(saveError ? "Leave? The latest progress could not be saved." : "Leave this game? You can resume it later.")) setGame(null); }} className="mt-4 w-full rounded-xl bg-zinc-900 px-4 py-3 text-sm font-bold text-zinc-400 ring-1 ring-zinc-800">Leave game</button>
  </main>;
}
