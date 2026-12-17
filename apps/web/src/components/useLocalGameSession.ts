"use client";

import { useEffect, useState } from "react";
import { useLocalProfiles } from "@/components/LocalProfiles";
import {
  loadLocalGame,
  saveLocalGame,
  type LocalGameStatus,
} from "@/lib/localGameRepository";

export function useLocalGameSession<T>(options: {
  gameId: string;
  saveKey?: string;
  rulesVersion: string;
  game: T | null;
  validate: (value: unknown) => T;
  status: (game: T) => LocalGameStatus;
  progressLabel?: string;
}) {
  const { gameId, saveKey = gameId, rulesVersion, game, validate, status, progressLabel } = options;
  const { activePlayer, profiles } = useLocalProfiles();
  const saveId = `${saveKey}:${activePlayer.id}`;
  const [savedGame, setSavedGame] = useState<T | null>(null);
  const [loadedSaveId, setLoadedSaveId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ready = loadedSaveId === saveId;

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => loadLocalGame(saveId, validate)).then((save) => {
      if (!cancelled) {
        setSavedGame(save?.state ?? null);
        setError(null);
        setLoadedSaveId(saveId);
      }
    }).catch((loadError) => {
      console.error(`Unable to load ${gameId} game`, loadError);
      if (!cancelled) {
        setSavedGame(null);
        setError("This saved game needs recovery. It was preserved and will not be overwritten.");
        setLoadedSaveId(saveId);
      }
    });
    return () => { cancelled = true; };
  }, [gameId, saveId, validate]);

  useEffect(() => {
    if (!ready || error || !game) return;
    let cancelled = false;
    void saveLocalGame({
      id: saveId,
      gameId,
      profileId: activePlayer.id === "guest" ? null : activePlayer.id,
      rulesVersion,
      status: status(game),
      progressLabel,
      state: game,
    }).then(() => {
      if (!cancelled) setSavedGame(game);
    }).catch((saveError) => {
      console.error(`Unable to save ${gameId} game`, saveError);
      if (!cancelled) setError("This game could not be saved. Play can continue, but this session may be lost if the app closes.");
    });
    return () => { cancelled = true; };
  }, [activePlayer.id, error, game, gameId, progressLabel, ready, rulesVersion, saveId, status]);

  return {
    saveId,
    activeLocalPlayer: activePlayer,
    localProfiles: profiles,
    savedGame,
    ready,
    error,
  } as const;
}
