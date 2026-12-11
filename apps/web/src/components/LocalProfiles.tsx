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
  createLocalProfile,
  createLocalProfilesState,
  LOCAL_GUEST,
  readLocalProfiles,
  selectLocalProfile,
  type LocalGuest,
  type LocalProfile,
  type LocalProfilesState,
} from "@/lib/localProfiles";
import { LOCAL_STORAGE_KEYS } from "@/lib/storageCompatibility";

type ActiveLocalPlayer = LocalProfile | LocalGuest;

type LocalProfilesContextValue = {
  ready: boolean;
  profiles: LocalProfile[];
  activePlayer: ActiveLocalPlayer;
  recoveryRequired: boolean;
  createProfile: (displayName: string) => void;
  selectProfile: (profileId: string) => void;
  useGuest: () => void;
};

const LocalProfilesContext = createContext<LocalProfilesContextValue | null>(null);

export function LocalProfiles({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<LocalProfilesState | null>(null);
  const [guestActive, setGuestActive] = useState(false);
  const [ready, setReady] = useState(false);
  const [recoveryRequired, setRecoveryRequired] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const result = readLocalProfiles(
        window.localStorage.getItem(LOCAL_STORAGE_KEYS.localProfiles),
      );
      if (result.status === "ready") {
        setState(result.state);
      } else if (result.status === "missing") {
        const now = new Date().toISOString();
        const initial = createLocalProfilesState(
          createLocalProfile("Player 1", crypto.randomUUID(), now),
        );
        window.localStorage.setItem(
          LOCAL_STORAGE_KEYS.localProfiles,
          JSON.stringify(initial),
        );
        setState(initial);
      } else {
        setRecoveryRequired(true);
        setGuestActive(true);
      }
      setReady(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const persist = useCallback((next: LocalProfilesState) => {
    window.localStorage.setItem(
      LOCAL_STORAGE_KEYS.localProfiles,
      JSON.stringify(next),
    );
    setState(next);
    setGuestActive(false);
  }, []);

  const createProfile = useCallback((displayName: string) => {
    const now = new Date().toISOString();
    const profile = createLocalProfile(displayName, crypto.randomUUID(), now);
    const next = state
      ? addLocalProfile(state, profile)
      : createLocalProfilesState(profile);
    persist(next);
  }, [persist, state]);

  const selectProfile = useCallback((profileId: string) => {
    if (!state) return;
    persist(selectLocalProfile(state, profileId));
  }, [persist, state]);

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
        createProfile,
        selectProfile,
        useGuest: () => setGuestActive(true),
      }}
    >
      {children}
    </LocalProfilesContext.Provider>
  );
}

export function useLocalProfiles() {
  const value = useContext(LocalProfilesContext);
  if (!value) throw new Error("useLocalProfiles must be used inside LocalProfiles");
  return value;
}
