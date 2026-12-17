"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useLocalProfiles } from "@/components/LocalProfiles";
import { listLocalGameSaves } from "@/lib/localGameRepository";
import { useOnlinePlatformSnapshot } from "@/lib/onlinePlatformRemote";
import { TinestyPlayerAvatar } from "@/components/PlayerAvatar";
import { PlayerProfileDetails } from "@/components/PlayerProfileDetails";

export function GameLibraryOverview() {
  const { activePlayer } = useLocalProfiles();
  const platform = useOnlinePlatformSnapshot();
  const [localActiveCount, setLocalActiveCount] = useState(0);
  useEffect(() => {
    let cancelled = false;
    void listLocalGameSaves(activePlayer.id === "guest" ? null : activePlayer.id)
      .then((saves) => { if (!cancelled) setLocalActiveCount(saves.filter(({ status }) => status === "active").length); })
      .catch(() => { if (!cancelled) setLocalActiveCount(0); });
    return () => { cancelled = true; };
  }, [activePlayer.id]);
  const activeCount = localActiveCount + platform.matches.filter(({ state }) => state !== "complete").length;
  const yourTurn = platform.matches.find(({ state }) => state === "yourTurn");
  const opponent = useMemo(() => yourTurn?.players.find((name) => name !== platform.account?.displayName) ?? yourTurn?.players.at(-1), [platform.account?.displayName, yourTurn]);
  return <div className="space-y-4">
    <div className="flex items-center gap-4 rounded-2xl bg-zinc-900/90 px-5 py-4 ring-1 ring-zinc-800">
      <TinestyPlayerAvatar playerName={activePlayer.displayName} avatarId={"avatarId" in activePlayer ? activePlayer.avatarId : null} avatarBackground={"avatarBackground" in activePlayer ? activePlayer.avatarBackground : null} className="size-11 rounded-full" />
      <span className="min-w-0 flex-1"><span className="block text-xs font-bold text-zinc-400">Playing as</span><span className="block truncate text-lg font-black text-white">{activePlayer.displayName}</span></span>
      {"avatarId" in activePlayer && <PlayerProfileDetails profile={activePlayer} profileId={activePlayer.id} buttonLabel="Expand" buttonClassName="rounded-full bg-violet-950 px-3 py-2 text-xs font-bold text-violet-200 ring-1 ring-violet-700" />}
      <Link href="/settings" className="rounded-full bg-zinc-800 px-3 py-2 text-xs font-bold text-zinc-400" aria-label={`${activeCount} active games. Open Settings.`}>{activeCount} active</Link>
    </div>
    {yourTurn && <Link href={`/matches/play?matchId=${encodeURIComponent(yourTurn.id)}`} className="flex items-center justify-between gap-4 rounded-2xl bg-zinc-800/90 px-5 py-4 ring-1 ring-zinc-700 transition hover:ring-violet-500 focus-visible:outline-2 focus-visible:outline-violet-400">
      <span><span className="block text-xs font-black uppercase text-violet-500">Your turn</span><span className="mt-1 block font-black text-white">{yourTurn.gameName}{opponent ? ` vs. ${opponent}` : ""}</span></span><span className="font-black text-violet-500">Open</span>
    </Link>}
  </div>;
}
