import { LOCAL_STORAGE_KEYS } from "./storageCompatibility.ts";

const STORAGE_KEY = LOCAL_STORAGE_KEYS.interstitialAdState;
const MAX_ADS_PER_DAY = 4;
const MIN_INTERVAL_MS = 5 * 60 * 1000;

type AdState = {
  date: string;
  completedGames: number;
  adsShown: number;
  lastShownAt: number;
};

function dayKey(now: Date): string {
  return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
}

export function completedGameShouldShowInterstitial(
  stored: string | null,
  now = new Date(),
): { show: boolean; state: AdState } {
  const date = dayKey(now);
  let state: AdState = { date, completedGames: 0, adsShown: 0, lastShownAt: 0 };
  try {
    const parsed = stored ? (JSON.parse(stored) as Partial<AdState>) : null;
    if (parsed?.date === date) state = { ...state, ...parsed, date };
  } catch {
    // A damaged preference should never interfere with finishing a game.
  }

  state.completedGames += 1;
  const scheduled = state.completedGames >= 2 && state.completedGames % 2 === 0;
  const cooledDown = now.getTime() - state.lastShownAt >= MIN_INTERVAL_MS;
  const show = scheduled && cooledDown && state.adsShown < MAX_ADS_PER_DAY;
  if (show) {
    state.adsShown += 1;
    state.lastShownAt = now.getTime();
  }
  return { show, state };
}

export function recordCompletedGameForInterstitial(): boolean {
  if (typeof window === "undefined") return false;
  const result = completedGameShouldShowInterstitial(
    window.localStorage.getItem(STORAGE_KEY),
  );
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(result.state));
  return result.show;
}
