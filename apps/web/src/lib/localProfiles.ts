import { generateLocalPlayerName } from "./playerAnimals.ts";

export const LOCAL_PROFILES_VERSION = 1 as const;

export type LocalProfile = {
  id: string;
  displayName: string;
  createdAt: string;
  updatedAt: string;
};

export type LocalProfilesState = {
  version: typeof LOCAL_PROFILES_VERSION;
  activeProfileId: string;
  profiles: LocalProfile[];
};

export type LocalGuest = {
  id: "guest";
  displayName: "Guest";
  transient: true;
};

export const LOCAL_GUEST: LocalGuest = {
  id: "guest",
  displayName: "Guest",
  transient: true,
};

export type LocalProfilesReadResult =
  | { status: "missing" }
  | { status: "ready"; state: LocalProfilesState }
  | { status: "recovery-required"; raw: string };

function isIsoDate(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

export function normalizeLocalProfileName(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

export function createLocalProfile(
  displayName: string,
  id: string,
  now: string,
): LocalProfile {
  const normalizedName = normalizeLocalProfileName(displayName);
  if (!normalizedName) throw new Error("A local player name is required.");
  if (!id) throw new Error("A local player identifier is required.");
  if (!isIsoDate(now)) throw new Error("A valid profile timestamp is required.");
  return {
    id,
    displayName: normalizedName,
    createdAt: now,
    updatedAt: now,
  };
}

export function createGeneratedLocalProfile(
  existingNames: readonly string[],
  id: string,
  now: string,
  random: () => number = Math.random,
): LocalProfile {
  return createLocalProfile(generateLocalPlayerName(existingNames, random), id, now);
}

export function createLocalProfilesState(profile: LocalProfile): LocalProfilesState {
  return {
    version: LOCAL_PROFILES_VERSION,
    activeProfileId: profile.id,
    profiles: [profile],
  };
}

export function addLocalProfile(
  state: LocalProfilesState,
  profile: LocalProfile,
): LocalProfilesState {
  if (state.profiles.some(({ id }) => id === profile.id)) {
    throw new Error("That local player identifier is already in use.");
  }
  return {
    ...state,
    activeProfileId: profile.id,
    profiles: [...state.profiles, profile],
  };
}

export function selectLocalProfile(
  state: LocalProfilesState,
  profileId: string,
): LocalProfilesState {
  if (!state.profiles.some(({ id }) => id === profileId)) {
    throw new Error("That local player does not exist.");
  }
  return { ...state, activeProfileId: profileId };
}

export function readLocalProfiles(raw: string | null): LocalProfilesReadResult {
  if (raw === null) return { status: "missing" };
  try {
    const parsed = JSON.parse(raw) as Partial<LocalProfilesState>;
    if (
      parsed.version !== LOCAL_PROFILES_VERSION ||
      typeof parsed.activeProfileId !== "string" ||
      !Array.isArray(parsed.profiles) ||
      parsed.profiles.length === 0
    ) {
      return { status: "recovery-required", raw };
    }
    const profiles: LocalProfile[] = [];
    const ids = new Set<string>();
    for (const candidate of parsed.profiles) {
      if (!candidate || typeof candidate !== "object") {
        return { status: "recovery-required", raw };
      }
      const profile = candidate as Partial<LocalProfile>;
      if (
        typeof profile.id !== "string" ||
        !profile.id ||
        ids.has(profile.id) ||
        typeof profile.displayName !== "string" ||
        !normalizeLocalProfileName(profile.displayName) ||
        !isIsoDate(profile.createdAt) ||
        !isIsoDate(profile.updatedAt)
      ) {
        return { status: "recovery-required", raw };
      }
      ids.add(profile.id);
      profiles.push({
        id: profile.id,
        displayName: normalizeLocalProfileName(profile.displayName),
        createdAt: profile.createdAt,
        updatedAt: profile.updatedAt,
      });
    }
    if (!ids.has(parsed.activeProfileId)) {
      return { status: "recovery-required", raw };
    }
    return {
      status: "ready",
      state: {
        version: LOCAL_PROFILES_VERSION,
        activeProfileId: parsed.activeProfileId,
        profiles,
      },
    };
  } catch {
    return { status: "recovery-required", raw };
  }
}
