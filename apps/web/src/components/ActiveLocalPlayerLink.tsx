"use client";

import Link from "next/link";
import { useLocalProfiles } from "@/components/LocalProfiles";
import { TinestyPlayerAvatar } from "@/components/PlayerAvatar";

export function ActiveLocalPlayerLink() {
  const { activePlayer, recoveryRequired } = useLocalProfiles();
  const guest = activePlayer.id === "guest";

  return (
    <Link
      href="/settings"
      aria-label={`Current local player: ${activePlayer.displayName}. Change local player in Settings.`}
      className="mb-6 flex items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900/55 px-3 py-2.5 transition hover:border-violet-600 hover:bg-violet-950/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
    >
      <TinestyPlayerAvatar playerName={activePlayer.displayName} avatarId={"avatarId" in activePlayer ? activePlayer.avatarId : null} avatarBackground={"avatarBackground" in activePlayer ? activePlayer.avatarBackground : null} className="size-9 rounded-full" />
      <span className="min-w-0 flex-1">
        <span className="block text-[0.65rem] font-bold uppercase tracking-[0.16em] text-zinc-500">
          Current local player
        </span>
        <span className="block truncate text-sm font-semibold text-zinc-200">
          {activePlayer.displayName}{guest ? " · Temporary guest" : ""}
        </span>
        {recoveryRequired && (
          <span className="mt-0.5 block text-xs text-amber-300">Saved players need recovery</span>
        )}
      </span>
      <span className="text-xs font-semibold text-violet-300">Change</span>
    </Link>
  );
}
