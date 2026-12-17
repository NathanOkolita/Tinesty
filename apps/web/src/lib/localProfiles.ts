import {
  generateLocalPlayerIdentity,
  validateHumanPlayerIdentity,
  type HumanPlayerIdentity,
} from "./playerIdentities.ts";

export const LOCAL_PROFILES_VERSION = 2 as const;

export type LocalProfile = HumanPlayerIdentity & {
  id: string;
  createdAt: string;
  updatedAt: string;
};

export type LocalProfilesState = {
  version: typeof LOCAL_PROFILES_VERSION;
  activeProfileId: string;
  profiles: LocalProfile[];
};

export type LocalGuest = { id: "guest"; displayName: "Guest"; transient: true };
export const LOCAL_GUEST: LocalGuest = { id: "guest", displayName: "Guest", transient: true };

export function defaultSeatNamesForActiveProfile(names: readonly string[], activeProfileName: string): string[] {
  const next = [...names];
  if (next.length === 0 || next[0] === activeProfileName) return next;
  const previousFirst = next[0]!;
  const existingIndex = next.indexOf(activeProfileName, 1);
  next[0] = activeProfileName;
  if (existingIndex >= 0) next[existingIndex] = previousFirst;
  return next;
}

export type LocalProfilesReadResult =
  | { status: "missing" }
  | { status: "ready"; state: LocalProfilesState }
  | { status: "reset-required"; raw: string }
  | { status: "recovery-required"; raw: string };

function isIsoDate(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

export function normalizeLocalProfileName(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

export function createLocalProfile(identity: HumanPlayerIdentity, id: string, now: string): LocalProfile {
  const validated = validateHumanPlayerIdentity(identity);
  if (!id) throw new Error("A local player identifier is required.");
  if (!isIsoDate(now)) throw new Error("A valid profile timestamp is required.");
  return { id, ...validated, createdAt: now, updatedAt: now };
}

export function updateLocalProfileIdentity(
  state: LocalProfilesState,
  profileId: string,
  identity: HumanPlayerIdentity,
  now: string,
): LocalProfilesState {
  if (!isIsoDate(now)) throw new Error("A valid profile timestamp is required.");
  if (!state.profiles.some(({ id }) => id === profileId)) throw new Error("That local player does not exist.");
  const validated = validateHumanPlayerIdentity(identity);
  if (state.profiles.some(({ id, displayName }) => id !== profileId && displayName === validated.displayName)) {
    throw new Error("That Dickens name is already used by another local player.");
  }
  return {
    ...state,
    profiles: state.profiles.map((profile) => profile.id === profileId
      ? { ...profile, ...validated, updatedAt: now }
      : profile),
  };
}

export function removeLocalProfile(state: LocalProfilesState, profileId: string): LocalProfilesState {
  if (state.profiles.length <= 1) throw new Error("Tinesty must keep at least one saved local player.");
  if (!state.profiles.some(({ id }) => id === profileId)) throw new Error("That local player does not exist.");
  const profiles = state.profiles.filter(({ id }) => id !== profileId);
  return { ...state, activeProfileId: state.activeProfileId === profileId ? profiles[0]!.id : state.activeProfileId, profiles };
}

export function createGeneratedLocalProfile(
  existingNames: readonly string[],
  id: string,
  now: string,
  random: () => number = Math.random,
): LocalProfile {
  return createLocalProfile(generateLocalPlayerIdentity(existingNames, random), id, now);
}

export function createLocalProfilesState(profile: LocalProfile): LocalProfilesState {
  return { version: LOCAL_PROFILES_VERSION, activeProfileId: profile.id, profiles: [profile] };
}

export function addLocalProfile(state: LocalProfilesState, profile: LocalProfile): LocalProfilesState {
  if (state.profiles.some(({ id }) => id === profile.id)) throw new Error("That local player identifier is already in use.");
  if (state.profiles.some(({ displayName }) => displayName === profile.displayName)) throw new Error("That Dickens name is already in use.");
  return { ...state, activeProfileId: profile.id, profiles: [...state.profiles, profile] };
}

export function selectLocalProfile(state: LocalProfilesState, profileId: string): LocalProfilesState {
  if (!state.profiles.some(({ id }) => id === profileId)) throw new Error("That local player does not exist.");
  return { ...state, activeProfileId: profileId };
}

export function readLocalProfiles(raw: string | null): LocalProfilesReadResult {
  if (raw === null) return { status: "missing" };
  try {
    const parsed = JSON.parse(raw) as Partial<LocalProfilesState> & { version?: number };
    const version = parsed.version as number | undefined;
    if (version === 1) return { status: "reset-required", raw };
    if (version !== LOCAL_PROFILES_VERSION || typeof parsed.activeProfileId !== "string"
      || !Array.isArray(parsed.profiles) || parsed.profiles.length === 0) return { status: "recovery-required", raw };
    const ids = new Set<string>();
    const names = new Set<string>();
    const profiles: LocalProfile[] = [];
    for (const candidate of parsed.profiles) {
      if (!candidate || typeof candidate !== "object") return { status: "recovery-required", raw };
      const profile = candidate as Partial<LocalProfile>;
      if (typeof profile.id !== "string" || !profile.id || ids.has(profile.id)
        || typeof profile.displayName !== "string" || names.has(profile.displayName)
        || typeof profile.avatarId !== "string" || typeof profile.avatarBackground !== "string"
        || !isIsoDate(profile.createdAt) || !isIsoDate(profile.updatedAt)) return { status: "recovery-required", raw };
      let identity: HumanPlayerIdentity;
      try {
        identity = validateHumanPlayerIdentity({
          displayName: profile.displayName,
          avatarId: profile.avatarId,
          avatarBackground: profile.avatarBackground as HumanPlayerIdentity["avatarBackground"],
        });
      } catch {
        return { status: "recovery-required", raw };
      }
      ids.add(profile.id);
      names.add(identity.displayName);
      profiles.push({ id: profile.id, ...identity, createdAt: profile.createdAt, updatedAt: profile.updatedAt });
    }
    if (!ids.has(parsed.activeProfileId)) return { status: "recovery-required", raw };
    return { status: "ready", state: { version: LOCAL_PROFILES_VERSION, activeProfileId: parsed.activeProfileId, profiles } };
  } catch {
    return { status: "recovery-required", raw };
  }
}
