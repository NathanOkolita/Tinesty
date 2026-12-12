import {
  changeGeneratedPlayerName,
  changePlayerAvatar,
  generateLocalPlayerName,
  playerIdentityFromName,
  type PlayerAnimalName,
} from "./playerAnimals.ts";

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
  if (!playerIdentityFromName(normalizedName)) {
    throw new Error("Local player names must use a generated adjective and animal.");
  }
  if (!id) throw new Error("A local player identifier is required.");
  if (!isIsoDate(now)) throw new Error("A valid profile timestamp is required.");
  return {
    id,
    displayName: normalizedName,
    createdAt: now,
    updatedAt: now,
  };
}

export function renameLocalProfile(
  state: LocalProfilesState,
  profileId: string,
  now: string,
  random: () => number = Math.random,
): LocalProfilesState {
  if (!isIsoDate(now)) throw new Error("A valid profile timestamp is required.");
  const current = state.profiles.find(({ id }) => id === profileId);
  if (!current) throw new Error("That local player does not exist.");
  const displayName = changeGeneratedPlayerName(
    current.displayName,
    state.profiles.map(({ displayName: name }) => name),
    random,
  );
  return {
    ...state,
    profiles: state.profiles.map((profile) => profile.id === profileId
      ? { ...profile, displayName, updatedAt: now }
      : profile),
  };
}

export function setLocalProfileAvatar(
  state: LocalProfilesState,
  profileId: string,
  avatarId: PlayerAnimalName,
  now: string,
): LocalProfilesState {
  if (!isIsoDate(now)) throw new Error("A valid profile timestamp is required.");
  const current = state.profiles.find(({ id }) => id === profileId);
  if (!current) throw new Error("That local player does not exist.");
  if (state.profiles.some((profile) => profile.id !== profileId
    && playerIdentityFromName(profile.displayName)?.avatarId === avatarId)) {
    throw new Error("That avatar is already used by another local player.");
  }
  const displayName = changePlayerAvatar(current.displayName, avatarId);
  return {
    ...state,
    profiles: state.profiles.map((profile) => profile.id === profileId
      ? { ...profile, displayName, updatedAt: now }
      : profile),
  };
}

export function removeLocalProfile(
  state: LocalProfilesState,
  profileId: string,
): LocalProfilesState {
  if (state.profiles.length <= 1) throw new Error("Tinesty must keep at least one saved local player.");
  if (!state.profiles.some(({ id }) => id === profileId)) throw new Error("That local player does not exist.");
  const profiles = state.profiles.filter(({ id }) => id !== profileId);
  return {
    ...state,
    activeProfileId: state.activeProfileId === profileId ? profiles[0]!.id : state.activeProfileId,
    profiles,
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
      const existingNames = profiles.map(({ displayName }) => displayName);
      const normalizedName = normalizeLocalProfileName(profile.displayName);
      const displayName = playerIdentityFromName(normalizedName)
        && !existingNames.includes(normalizedName)
        && !profiles.some((saved) => playerIdentityFromName(saved.displayName)?.avatarId
          === playerIdentityFromName(normalizedName)?.avatarId)
        ? normalizedName
        : generateLocalPlayerName(existingNames, seededRandom(`${profile.id}:${normalizedName}`));
      profiles.push({
        id: profile.id,
        displayName,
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

function seededRandom(seed: string): () => number {
  let value = 2166136261;
  for (const character of seed) value = Math.imul(value ^ character.charCodeAt(0), 16777619);
  return () => {
    value += 0x6d2b79f5;
    let next = value;
    next = Math.imul(next ^ (next >>> 15), next | 1);
    next ^= next + Math.imul(next ^ (next >>> 7), next | 61);
    return ((next ^ (next >>> 14)) >>> 0) / 4294967296;
  };
}
