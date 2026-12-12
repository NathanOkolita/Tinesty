"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  addLocalProfile,
  createGeneratedLocalProfile,
  createLocalProfilesState,
  LOCAL_GUEST,
  readLocalProfiles,
  removeLocalProfile,
  renameLocalProfile,
  selectLocalProfile,
  setLocalProfileAvatar,
  type LocalGuest,
  type LocalProfile,
  type LocalProfilesState,
} from "@/lib/localProfiles";
import type { PlayerAnimalName } from "@/lib/playerAnimals";
import { deleteLocalPlayerBrowserGames } from "@/lib/localGameRepository";
import { LOCAL_STORAGE_KEYS } from "@/lib/storageCompatibility";
import { importCompatibilityStorage } from "@/lib/nativeDatabase";
import {
  readNativeLocalProfiles,
  deleteNativeLocalProfile,
  writeNativeLocalProfiles,
} from "@/lib/localProfileRepository";

type ActiveLocalPlayer = LocalProfile | LocalGuest;

type LocalProfilesContextValue = {
  ready: boolean;
  profiles: LocalProfile[];
  activePlayer: ActiveLocalPlayer;
  recoveryRequired: boolean;
  persistenceError: string | null;
  createProfile: () => Promise<void>;
  changeProfileName: (profileId: string) => Promise<void>;
  setProfileAvatar: (profileId: string, avatarId: PlayerAnimalName) => Promise<void>;
  removeProfile: (profileId: string) => Promise<void>;
  selectProfile: (profileId: string) => Promise<void>;
  useGuest: () => void;
};

const LocalProfilesContext = createContext<LocalProfilesContextValue | null>(null);

export function LocalProfiles({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<LocalProfilesState | null>(null);
  const [guestActive, setGuestActive] = useState(false);
  const [ready, setReady] = useState(false);
  const [recoveryRequired, setRecoveryRequired] = useState(false);
  const [persistenceError, setPersistenceError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => { void (async () => {
      const result = readLocalProfiles(
        window.localStorage.getItem(LOCAL_STORAGE_KEYS.localProfiles),
      );
      let sourceState: LocalProfilesState | null = null;
      if (result.status === "ready") {
        sourceState = result.state;
      } else if (result.status === "missing") {
        const now = new Date().toISOString();
        const initial = createLocalProfilesState(
          createGeneratedLocalProfile([], crypto.randomUUID(), now),
        );
        window.localStorage.setItem(
          LOCAL_STORAGE_KEYS.localProfiles,
          JSON.stringify(initial),
        );
        sourceState = initial;
      } else {
        setRecoveryRequired(true);
        setGuestActive(true);
      }
      if (sourceState) {
        try {
          await importCompatibilityStorage(window.localStorage);
        } catch (error) {
          // A malformed unrelated preference must not make valid local profiles
          // unavailable. The preference importer remains retryable.
          console.error("Unable to import native preferences", error);
        }
        try {
          const nativeState = await readNativeLocalProfiles();
          if (!nativeState) await writeNativeLocalProfiles(sourceState);
          if (!cancelled) setState(nativeState ?? sourceState);
        } catch (error) {
          console.error("Unable to read native local-player data", error);
          if (!cancelled) {
            setState(sourceState);
            setGuestActive(true);
            setRecoveryRequired(true);
            setPersistenceError("Native local-player storage needs recovery. Saved values were preserved and editing is disabled.");
          }
        }
      }
      if (!cancelled) setReady(true);
    })(); }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  const persist = useCallback(async (next: LocalProfilesState) => {
    if (persistenceError) throw new Error(persistenceError);
    await writeNativeLocalProfiles(next);
    window.localStorage.setItem(
      LOCAL_STORAGE_KEYS.localProfiles,
      JSON.stringify(next),
    );
    setState(next);
    setGuestActive(false);
  }, [persistenceError]);

  const createProfile = useCallback(async () => {
    const now = new Date().toISOString();
    const profile = createGeneratedLocalProfile(
      state?.profiles.map(({ displayName }) => displayName) ?? [],
      crypto.randomUUID(),
      now,
    );
    const next = state
      ? addLocalProfile(state, profile)
      : createLocalProfilesState(profile);
    await persist(next);
  }, [persist, state]);

  const selectProfile = useCallback(async (profileId: string) => {
    if (!state) return;
    await persist(selectLocalProfile(state, profileId));
  }, [persist, state]);

  const changeProfileName = useCallback(async (profileId: string) => {
    if (!state) return;
    await persist(renameLocalProfile(state, profileId, new Date().toISOString()));
  }, [persist, state]);

  const setProfileAvatar = useCallback(async (profileId: string, avatarId: PlayerAnimalName) => {
    if (!state) return;
    await persist(setLocalProfileAvatar(state, profileId, avatarId, new Date().toISOString()));
  }, [persist, state]);

  const removeProfile = useCallback(async (profileId: string) => {
    if (!state) return;
    if (persistenceError) throw new Error(persistenceError);
    const next = removeLocalProfile(state, profileId);
    await deleteNativeLocalProfile(profileId, next);
    deleteLocalPlayerBrowserGames(profileId);
    window.localStorage.setItem(LOCAL_STORAGE_KEYS.localProfiles, JSON.stringify(next));
    setState(next);
    setGuestActive(false);
  }, [persistenceError, state]);

  const activePlayer = useMemo<ActiveLocalPlayer>(() => {
    if (guestActive || !state) return LOCAL_GUEST;
    return state.profiles.find(({ id }) => id === state.activeProfileId) ?? LOCAL_GUEST;
  }, [guestActive, state]);

  return (
    <LocalProfilesContext.Provider
      value={{
        ready,
        profiles: state?.profiles ?? [],
        activePlayer,
        recoveryRequired,
        persistenceError,
        createProfile,
        changeProfileName,
        setProfileAvatar,
        removeProfile,
        selectProfile,
        useGuest: () => setGuestActive(true),
      }}
    >
      {ready ? children : null}
    </LocalProfilesContext.Provider>
  );
}

export function useLocalProfiles() {
  const value = useContext(LocalProfilesContext);
  if (!value) throw new Error("useLocalProfiles must be used inside LocalProfiles");
  return value;
}
