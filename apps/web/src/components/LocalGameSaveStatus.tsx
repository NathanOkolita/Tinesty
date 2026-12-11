"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useLocalProfiles } from "@/components/LocalProfiles";
import { listLocalGameSaves, type LocalGameSaveSummary } from "@/lib/localGameRepository";

const LocalGameSaveStatusContext = createContext<ReadonlyMap<string, LocalGameSaveSummary> | null>(null);

export function LocalGameSaveStatusProvider({ children }: { children: React.ReactNode }) {
  const { activePlayer } = useLocalProfiles();
  const [saves, setSaves] = useState<LocalGameSaveSummary[]>([]);
  useEffect(() => {
    let cancelled = false;
    void listLocalGameSaves(activePlayer.id === "guest" ? null : activePlayer.id)
      .then((next) => { if (!cancelled) setSaves(next); })
      .catch((error) => {
        console.error("Unable to list local game saves", error);
        if (!cancelled) setSaves([]);
      });
    return () => { cancelled = true; };
  }, [activePlayer.id]);
  const byGame = useMemo(() => new Map(saves.map((save) => [save.gameId, save])), [saves]);
  return <LocalGameSaveStatusContext value={byGame}>{children}</LocalGameSaveStatusContext>;
}

export function LocalGameSaveBadge({ gameId }: { gameId: string }) {
  const saves = useContext(LocalGameSaveStatusContext);
  const save = saves?.get(gameId);
  if (!save || save.status !== "active") return null;
  return <span className="rounded-full bg-cyan-400/15 px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-wide text-cyan-200 ring-1 ring-cyan-500/30">Resume</span>;
}
