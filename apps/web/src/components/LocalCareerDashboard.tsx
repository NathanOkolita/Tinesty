"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocalProfiles } from "@/components/LocalProfiles";
import { TinestyPlayerAvatar } from "@/components/PlayerAvatar";
import { AI_OPPONENTS } from "@/lib/aiRoster";
import type { LocalGameCareer } from "@/lib/localCareer";
import { readLocalCareers } from "@/lib/localCareerRepository";

const GAMES = [
  ["high-roller", "Busted"], ["run-down", "Run Down"], ["frustration", "Frustration"],
  ["investment-dynasty", "Investment Tinesty"], ["transport-tinesty", "Transport Tinesty"],
] as const;
const ACHIEVEMENT_LABELS: Readonly<Record<string, string>> = {
  "high-roller:exact-finish": "Exact Finish",
  "run-down:empty-reserve": "Ran It Down",
  "frustration:stage-nine": "Stage Nine Champion",
  "investment-dynasty:top-dynasty": "Top Dynasty",
  "transport-tinesty:network-leader": "Transport Leader",
};

export function LocalCareerDashboard() {
  const { activePlayer } = useLocalProfiles();
  const [careers, setCareers] = useState<LocalGameCareer[]>([]);
  const [gameId, setGameId] = useState<(typeof GAMES)[number][0]>("high-roller");
  useEffect(() => {
    let cancelled = false;
    void readLocalCareers(activePlayer.id).then((value) => { if (!cancelled) setCareers(value); }).catch(() => { if (!cancelled) setCareers([]); });
    return () => { cancelled = true; };
  }, [activePlayer.id]);
  const career = useMemo(() => careers.find((candidate) => candidate.gameId === gameId), [careers, gameId]);
  return <section className="mb-6 rounded-2xl bg-violet-950/25 p-4 ring-1 ring-violet-800/50">
    <div className="flex items-center gap-3"><TinestyPlayerAvatar playerName={activePlayer.displayName} avatarId={"avatarId" in activePlayer ? activePlayer.avatarId : null} avatarBackground={"avatarBackground" in activePlayer ? activePlayer.avatarBackground : null} className="size-12 rounded-full" /><span><h2 className="font-black text-white">{activePlayer.displayName}&apos;s game careers</h2><p className="mt-1 text-xs text-zinc-400">Positive progress is stored for this player on this device. Wins and opponent records are attributed in one-human games.</p></span></div>
    <div className="mt-3 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Tinesty game career">
      {GAMES.map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={gameId === id} onClick={() => setGameId(id)} className={`shrink-0 rounded-lg px-3 py-2 text-xs font-bold ring-1 ${gameId === id ? "bg-violet-600 text-white ring-violet-400" : "bg-zinc-950 text-zinc-400 ring-zinc-700"}`}>{label}</button>)}
    </div>
    {!career ? <p className="mt-4 rounded-xl bg-zinc-950/60 p-4 text-center text-sm text-zinc-500">Finish a game to begin this local career.</p> : <>
      <div className="mt-4 grid grid-cols-3 gap-2">
        <Stat label="Completed" value={career.gamesCompleted} /><Stat label="Wins" value={career.wins} /><Stat label={career.personalBest?.label ?? "Personal best"} value={career.personalBest ? `${career.personalBest.value.toLocaleString()} ${career.personalBest.unit}` : "—"} />
      </div>
      {career.achievements.length > 0 && <div className="mt-4"><h3 className="text-xs font-black uppercase tracking-wide text-amber-300">Achievements</h3><div className="mt-2 flex flex-wrap gap-2">{career.achievements.filter((achievement) => achievement.startsWith("completed:") || ACHIEVEMENT_LABELS[achievement]).map((achievement) => <span key={achievement} className="rounded-full bg-amber-400/10 px-3 py-1 text-xs font-bold text-amber-200 ring-1 ring-amber-500/30">🏆 {ACHIEVEMENT_LABELS[achievement] ?? `${achievement.split(":")[1]} games completed`}</span>)}</div></div>}
      {Object.keys(career.opponents).length > 0 && <div className="mt-4"><h3 className="text-xs font-black uppercase tracking-wide text-cyan-300">Computer opponents</h3><div className="mt-2 grid gap-2 sm:grid-cols-2">{AI_OPPONENTS.filter(({ id }) => career.opponents[id]).map((opponent) => { const record = career.opponents[opponent.id]!; return <div key={opponent.id} className="flex items-center gap-3 rounded-xl bg-zinc-950/65 p-3 ring-1 ring-zinc-800"><TinestyPlayerAvatar playerName={opponent.name} opponentId={opponent.id} className="size-12" /><div className="min-w-0 text-xs text-zinc-400"><b className="block truncate text-sm text-white">{opponent.name}</b><span>{record.gamesCompleted} completed · {record.wins} {record.wins === 1 ? "win" : "wins"}</span>{career.achievements.includes(`defeated:${opponent.id}`) && <span className="block font-bold text-amber-300">Defeated ✓</span>}</div></div>; })}</div></div>}
    </>}
  </section>;
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return <div className="min-w-0 rounded-xl bg-zinc-950/70 p-3 text-center"><p className="truncate text-lg font-black text-emerald-300">{value}</p><p className="mt-1 text-[0.65rem] text-zinc-500">{label}</p></div>;
}
