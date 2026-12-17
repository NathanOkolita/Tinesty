"use client";

import { useState } from "react";
import { runDownRankIsPlayable, runDownViewerStage, type OnlineRunDownTile, type OnlineRunDownView } from "@/lib/onlineRunDown";
import { TinestyPlayerAvatar } from "@/components/PlayerAvatar";
import type { PlatformPlayerSummary } from "@/lib/onlinePlatformContract";

const COLORS: Record<OnlineRunDownTile["color"], string> = {
  violet: "border-violet-300 bg-violet-700 text-white",
  cyan: "border-cyan-300 bg-cyan-700 text-white",
  amber: "border-amber-200 bg-amber-500 text-zinc-950",
  rose: "border-rose-300 bg-rose-700 text-white",
};

function Tile({ tile }: { tile: OnlineRunDownTile }) {
  return <span className={`grid size-14 place-items-center rounded-xl border-2 text-lg font-black ${COLORS[tile.color]}`}>{tile.rank}</span>;
}

export function OnlineRunDownMatch({ view, playerId, profiles = [], busy, onCommand }: {
  view: OnlineRunDownView;
  playerId: string;
  profiles?: readonly PlatformPlayerSummary[];
  busy: boolean;
  onCommand: (command: unknown) => Promise<void>;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const own = view.players.find((player) => player.playerId === playerId);
  const stage = runDownViewerStage(view, playerId);
  const ownTurn = view.currentPlayerId === playerId;
  const visible = stage === "hand" ? own?.hand ?? [] : stage === "face-up" ? own?.faceUp ?? [] : [];
  const legal = new Set(visible.filter((tile) => runDownRankIsPlayable(tile.rank, view.pile)).map((tile) => tile.id));
  const selectedRank = visible.find((tile) => selected.includes(tile.id))?.rank;
  const submit = async (command: unknown) => { await onCommand(command); setSelected([]); };

  if (!own) return <p className="rounded-xl bg-rose-950/60 p-4 text-rose-200">Your player seat is unavailable.</p>;
  if (stage === "setup") {
    return <section className="rounded-2xl bg-zinc-900 p-4 ring-1 ring-zinc-800"><h2 className="text-lg font-black text-white">Choose three face-up tiles</h2><p className="mt-1 text-sm text-zinc-400">Only you can see these setup tiles.</p><div className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-8">{(own.setupCards ?? []).map((tile) => <button key={tile.id} type="button" disabled={busy} aria-pressed={selected.includes(tile.id)} onClick={() => setSelected((current) => current.includes(tile.id) ? current.filter((id) => id !== tile.id) : current.length < 3 ? [...current, tile.id] : current)} className={`rounded-xl p-1 ${selected.includes(tile.id) ? "ring-4 ring-emerald-400" : "ring-1 ring-zinc-700"}`}><Tile tile={tile} /></button>)}</div><button type="button" disabled={busy || selected.length !== 3} onClick={() => void submit({ type: "confirm-setup", tileIds: selected })} className="mt-4 w-full rounded-xl bg-violet-600 px-4 py-3 font-black text-white disabled:opacity-40">Confirm setup</button></section>;
  }

  return <div className="space-y-4">
    <section className="grid grid-cols-2 gap-2 sm:grid-cols-4">{view.players.map((player) => { const profile = profiles.find(({ playerId: id }) => id === player.playerId); return <article key={player.playerId} className={`rounded-xl p-3 ring-1 ${view.currentPlayerId === player.playerId ? "bg-violet-950/60 ring-violet-500" : "bg-zinc-900 ring-zinc-800"}`}><div className="flex items-center gap-2"><TinestyPlayerAvatar playerName={player.displayName} avatarId={profile?.avatarId} avatarBackground={profile?.avatarBackground} className="size-9 rounded-full" /><p className="truncate text-sm font-black text-white">{player.displayName}</p></div><p className="mt-1 text-xs text-zinc-400">Hand {player.handCount} · Hidden {player.faceDownCount}</p><div className="mt-2 flex flex-wrap gap-1">{player.faceUp.map((tile) => <Tile key={tile.id} tile={tile} />)}</div></article>; })}</section>
    <section className="rounded-2xl bg-zinc-900 p-4 text-center ring-1 ring-zinc-800"><p className="text-xs font-bold uppercase tracking-wider text-zinc-500">Pile · {view.pile.length} tiles</p><div className="mt-3 flex justify-center">{view.pile.length ? <Tile tile={view.pile[view.pile.length - 1]!} /> : <span className="grid size-14 place-items-center rounded-xl border border-dashed border-zinc-600 text-xs text-zinc-500">Empty</span>}</div><p className="mt-2 text-xs text-zinc-500">Draw pile {view.drawPileCount} · Cleared {view.clearedCount}</p></section>
    {!ownTurn && view.phase !== "finished" && <p className="rounded-xl bg-zinc-900 p-4 text-center text-sm text-zinc-300">Waiting for {view.players.find((player) => player.playerId === view.currentPlayerId)?.displayName ?? "another player"}.</p>}
    {ownTurn && (stage === "hand" || stage === "face-up") && <section className="rounded-2xl bg-violet-950/30 p-4 ring-1 ring-violet-700/50"><h2 className="font-black text-white">Your {stage === "hand" ? "hand" : "face-up tiles"}</h2><div className="mt-3 flex flex-wrap gap-2">{visible.map((tile) => { const playable = legal.has(tile.id); const compatible = !selectedRank || tile.rank === selectedRank; return <button key={tile.id} type="button" disabled={busy || !playable || !compatible} aria-pressed={selected.includes(tile.id)} onClick={() => setSelected((current) => current.includes(tile.id) ? current.filter((id) => id !== tile.id) : [...current, tile.id])} className={`rounded-xl p-1 disabled:opacity-30 ${selected.includes(tile.id) ? "ring-4 ring-emerald-400" : "ring-1 ring-zinc-700"}`}><Tile tile={tile} /></button>; })}</div>{legal.size > 0 ? <button type="button" disabled={busy || selected.length === 0} onClick={() => void submit({ type: "play", tileIds: selected })} className="mt-4 w-full rounded-xl bg-violet-600 px-4 py-3 font-black text-white disabled:opacity-40">Play selected</button> : <button type="button" disabled={busy || view.pile.length === 0} onClick={() => void submit({ type: "pick-up" })} className="mt-4 w-full rounded-xl bg-amber-600 px-4 py-3 font-black text-white disabled:opacity-40">Pick up pile</button>}</section>}
    {ownTurn && stage === "face-down" && <section className="rounded-2xl bg-violet-950/30 p-4 ring-1 ring-violet-700/50"><h2 className="font-black text-white">Choose one hidden tile</h2><p className="mt-1 text-sm text-zinc-400">Its value stays private until this committed move.</p><div className="mt-3 flex flex-wrap gap-2">{Array.from({ length: own.faceDownCount }, (_, index) => <button key={index} type="button" disabled={busy} onClick={() => void submit({ type: "play-hidden", hiddenIndex: index })} className="grid size-14 place-items-center rounded-xl border-2 border-violet-400 bg-gradient-to-br from-violet-900 to-zinc-950 font-black text-violet-200">T</button>)}</div></section>}
  </div>;
}
