"use client";

import { AppShell } from "@/components/AppShell";
import type { AiAnimationSpeed } from "@/lib/aiPresentation";
export type { AiAnimationSpeed } from "@/lib/aiPresentation";
import {
  LOCAL_STORAGE_KEYS,
  SESSION_STORAGE_KEYS,
  type CompatibilityStorageKey,
} from "@/lib/storageCompatibility";
import {
  readNativePreferenceSnapshot,
  writeNativePreferences,
  type PreferenceWrite,
} from "@/lib/preferenceRepository";
import {
  DEFAULT_LOCAL_RETENTION,
  parseLocalRetention,
  pruneExpiredCompletedGames,
  type LocalRetention,
} from "@/lib/localDataMaintenance";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

export type AccomplishmentMode =
  "easy" | "medium" | "hard" | "lightning" | "waterfall";
export type ModeStats = {
  gamesPlayed: number;
  totalScore: number;
  bestScore: number;
  totalWords: number;
  longestWord: string;
};
export type PlayerStats = {
  roundsPlayed: number;
  totalScore: number;
  bestScore: number;
  totalWords: number;
  totalMilestones: number;
  trophyWordLengths: number[];
  boardCompleted: boolean;
  byMode: Record<AccomplishmentMode, ModeStats>;
};
type AppStateValue = {
  preferencePersistenceError: string | null;
  soundEnabled: boolean;
  musicEnabled: boolean;
  soundVolume: number;
  musicVolume: number;
  musicCategory: MusicCategory;
  hapticsEnabled: boolean;
  highContrast: boolean;
  reducedMotion: boolean;
  aiAnimationSpeed: AiAnimationSpeed;
  localRetention: LocalRetention;
  setSoundEnabled: (enabled: boolean) => void;
  setMusicEnabled: (enabled: boolean) => void;
  setSoundVolume: (volume: number) => void;
  setMusicVolume: (volume: number) => void;
  setMusicCategory: (category: MusicCategory) => void;
  setHapticsEnabled: (enabled: boolean) => void;
  setHighContrast: (enabled: boolean) => void;
  setReducedMotion: (enabled: boolean) => void;
  setAiAnimationSpeed: (speed: AiAnimationSpeed) => void;
  setLocalRetention: (retention: LocalRetention) => void;
  boardColor: string;
  tileColor: string;
  buttonColor: string;
  setBoardColor: (color: string) => void;
  setTileColor: (color: string) => void;
  setButtonColor: (color: string) => void;
  resetThemeColors: () => void;
  setGameplayActive: (active: boolean) => void;
  setMusicTimeRemaining: (remainingMs: number, startingMs: number) => void;
  stats: PlayerStats;
  recordRound: (
    score: number,
    words: number,
    milestones: number,
    mode: AccomplishmentMode,
    longestWord: string,
    wordLengths: number[],
    boardCompleted: boolean,
  ) => void;
  resetStats: () => void;
};

const initialStats: PlayerStats = {
  roundsPlayed: 0,
  totalScore: 0,
  bestScore: 0,
  totalWords: 0,
  totalMilestones: 0,
  trophyWordLengths: [],
  boardCompleted: false,
  byMode: {
    easy: { gamesPlayed: 0, totalScore: 0, bestScore: 0, totalWords: 0, longestWord: "" },
    medium: { gamesPlayed: 0, totalScore: 0, bestScore: 0, totalWords: 0, longestWord: "" },
    hard: { gamesPlayed: 0, totalScore: 0, bestScore: 0, totalWords: 0, longestWord: "" },
    lightning: { gamesPlayed: 0, totalScore: 0, bestScore: 0, totalWords: 0, longestWord: "" },
    waterfall: { gamesPlayed: 0, totalScore: 0, bestScore: 0, totalWords: 0, longestWord: "" },
  },
};

function normalizeModeStats(value: unknown): ModeStats {
  const saved =
    value && typeof value === "object" ? (value as Partial<ModeStats>) : {};
  return {
    gamesPlayed: Number.isFinite(saved.gamesPlayed)
      ? Number(saved.gamesPlayed)
      : 0,
    totalScore: Number.isFinite(saved.totalScore)
      ? Number(saved.totalScore)
      : 0,
    bestScore: Number.isFinite(saved.bestScore) ? Number(saved.bestScore) : 0,
    totalWords: Number.isFinite(saved.totalWords)
      ? Number(saved.totalWords)
      : 0,
    longestWord: typeof saved.longestWord === "string" ? saved.longestWord : "",
  };
}

function normalizeStats(value: unknown): PlayerStats {
  if (!value || typeof value !== "object") return initialStats;
  const saved = value as Partial<PlayerStats>;
  const byMode = saved.byMode;
  return {
    roundsPlayed: Number.isFinite(saved.roundsPlayed)
      ? Number(saved.roundsPlayed)
      : 0,
    totalScore: Number.isFinite(saved.totalScore)
      ? Number(saved.totalScore)
      : 0,
    bestScore: Number.isFinite(saved.bestScore) ? Number(saved.bestScore) : 0,
    totalWords: Number.isFinite(saved.totalWords)
      ? Number(saved.totalWords)
      : 0,
    totalMilestones: Number.isFinite(saved.totalMilestones)
      ? Number(saved.totalMilestones)
      : 0,
    trophyWordLengths: Array.isArray(saved.trophyWordLengths)
      ? saved.trophyWordLengths.filter((length): length is number => Number.isInteger(length) && length >= 5 && length <= 11)
      : [],
    boardCompleted: saved.boardCompleted === true,
    byMode: {
      easy: normalizeModeStats(byMode?.easy),
      medium: normalizeModeStats(byMode?.medium),
      hard: normalizeModeStats(byMode?.hard),
      lightning: normalizeModeStats(byMode?.lightning),
      waterfall: normalizeModeStats(byMode?.waterfall),
    },
  };
}

const MAX_MUSIC_PLAYBACK_RATE = 1.5;
const DEFAULT_BOARD_COLOR = "#18181b";
const DEFAULT_TILE_COLOR = "#3f3f46";
const DEFAULT_BUTTON_COLOR = "#7c3aed";
const validColor = (value: string | null, fallback: string) =>
  value && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
const contrastColor = (hex: string) => {
  const value = Number.parseInt(hex.slice(1), 16);
  const luminance = ((value >> 16) * 299 + ((value >> 8) & 255) * 587 + (value & 255) * 114) / 1000;
  return luminance > 145 ? "#18181b" : "#ffffff";
};

const MIN_MUSIC_PLAYBACK_RATE = 1;

export const MUSIC_CATEGORIES = [
  "Classical Piano",
  "Techno",
  "Bluegrass",
  "Hip-Hop",
  "Country",
] as const;
export type MusicCategory = (typeof MUSIC_CATEGORIES)[number];

/**
 * Relative genre tempos applied before the countdown acceleration. The source
 * compositions have different written BPMs, so ratios are more reliable than
 * pretending every track can be normalized to one absolute BPM.
 */
export const MUSIC_STYLE_PROFILES: Record<
  MusicCategory,
  { baseRate: number; tempoLabel: string }
> = {
  "Classical Piano": { baseRate: 1, tempoLabel: "Original tempo" },
  Techno: { baseRate: 1.2, tempoLabel: "Driving · 20% faster" },
  Bluegrass: { baseRate: 1.25, tempoLabel: "Fast picking · 25% faster" },
  "Hip-Hop": { baseRate: 1.12, tempoLabel: "Upbeat groove · 12% faster" },
  Country: { baseRate: 1.07, tempoLabel: "Easy drive · 7% faster" },
};

export function musicPlaybackRate(
  remainingMs: number,
  startingMs: number,
  category: MusicCategory = "Classical Piano",
): number {
  const baseRate = MUSIC_STYLE_PROFILES[category].baseRate;
  if (startingMs <= 0) return baseRate;
  const progress = 1 - remainingMs / startingMs;
  const countdownRate = Math.min(
    MAX_MUSIC_PLAYBACK_RATE,
    Math.max(MIN_MUSIC_PLAYBACK_RATE, 1 + progress * 0.5),
  );
  return baseRate * countdownRate;
}

export function usesIOSAudioPlayback(): boolean {
  if (typeof navigator === "undefined") return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

/**
 * iOS WebKit can stutter when pitch-correcting an OGG stream while its rate is
 * adjusted every second. Quantized rate changes and native pitch shifting keep
 * playback continuous while preserving the countdown acceleration.
 */
export function applyMusicPlaybackRate(
  audio: HTMLAudioElement,
  requestedRate: number,
): void {
  const isIOS = usesIOSAudioPlayback();
  const step = isIOS ? 0.05 : 0.01;
  const nextRate = Math.round(requestedRate / step) * step;
  if (Math.abs(audio.playbackRate - nextRate) >= step / 2) {
    audio.playbackRate = nextRate;
  }
  audio.preservesPitch = !isIOS;
}

export const MUSIC_TRACKS = [
  {
    category: "Classical Piano",
    composer: "Claude Debussy",
    title: "Clair de lune",
    src: "/audio/poc/poc-debussy-clair-de-lune-piano.ogg",
  },
  {
    category: "Classical Piano",
    composer: "Wolfgang Amadeus Mozart",
    title: "Eine kleine Nachtmusik",
    src: "/audio/poc/poc-mozart-eine-kleine-nachtmusik-piano.ogg",
  },
  {
    category: "Classical Piano",
    composer: "Wolfgang Amadeus Mozart",
    title: "Sonata No. 11: Alla Turca",
    src: "/audio/poc/poc-mozart-sonata11-alla-turca-piano.ogg",
  },
  {
    category: "Classical Piano",
    composer: "Johann Sebastian Bach",
    title: "Toccata and Fugue in D minor",
    src: "/audio/poc/poc-bach-toccata-fugue-bwv565-piano.ogg",
  },
  {
    category: "Classical Piano",
    composer: "Johann Sebastian Bach",
    title: "Cello Suite No. 1: Prelude",
    src: "/audio/poc/poc-bach-cello-suite1-prelude-piano.ogg",
  },
  {
    category: "Classical Piano",
    composer: "Ludwig van Beethoven",
    title: "Symphony No. 5",
    src: "/audio/poc/poc-beethoven-symphony5-piano.ogg",
  },
  {
    category: "Classical Piano",
    composer: "Ludwig van Beethoven",
    title: "Für Elise",
    src: "/audio/poc/poc-beethoven-fur-elise-piano.ogg",
  },
  {
    category: "Techno",
    composer: "Claude Debussy",
    title: "Clair de lune",
    src: "/audio/poc/poc-debussy-clair-de-lune-techno.ogg",
  },
  {
    category: "Techno",
    composer: "Wolfgang Amadeus Mozart",
    title: "Eine kleine Nachtmusik",
    src: "/audio/poc/poc-mozart-eine-kleine-nachtmusik-techno.ogg",
  },
  {
    category: "Techno",
    composer: "Wolfgang Amadeus Mozart",
    title: "Sonata No. 11: Alla Turca",
    src: "/audio/poc/poc-mozart-sonata11-alla-turca-techno.ogg",
  },
  {
    category: "Techno",
    composer: "Johann Sebastian Bach",
    title: "Toccata and Fugue in D minor",
    src: "/audio/poc/poc-bach-toccata-fugue-bwv565-techno.ogg",
  },
  {
    category: "Techno",
    composer: "Johann Sebastian Bach",
    title: "Cello Suite No. 1: Prelude",
    src: "/audio/poc/poc-bach-cello-suite1-prelude-techno.ogg",
  },
  {
    category: "Techno",
    composer: "Ludwig van Beethoven",
    title: "Symphony No. 5",
    src: "/audio/poc/poc-beethoven-symphony5-techno.ogg",
  },
  {
    category: "Techno",
    composer: "Ludwig van Beethoven",
    title: "Für Elise",
    src: "/audio/poc/poc-beethoven-fur-elise-techno.ogg",
  },
  {
    category: "Bluegrass",
    composer: "Claude Debussy",
    title: "Clair de lune",
    src: "/audio/poc/poc-debussy-clair-de-lune-bluegrass.ogg",
  },
  {
    category: "Bluegrass",
    composer: "Wolfgang Amadeus Mozart",
    title: "Eine kleine Nachtmusik",
    src: "/audio/poc/poc-mozart-eine-kleine-nachtmusik-bluegrass.ogg",
  },
  {
    category: "Bluegrass",
    composer: "Wolfgang Amadeus Mozart",
    title: "Sonata No. 11: Alla Turca",
    src: "/audio/poc/poc-mozart-sonata11-alla-turca-bluegrass.ogg",
  },
  {
    category: "Bluegrass",
    composer: "Johann Sebastian Bach",
    title: "Toccata and Fugue in D minor",
    src: "/audio/poc/poc-bach-toccata-fugue-bwv565-bluegrass.ogg",
  },
  {
    category: "Bluegrass",
    composer: "Johann Sebastian Bach",
    title: "Cello Suite No. 1: Prelude",
    src: "/audio/poc/poc-bach-cello-suite1-prelude-bluegrass.ogg",
  },
  {
    category: "Bluegrass",
    composer: "Ludwig van Beethoven",
    title: "Symphony No. 5",
    src: "/audio/poc/poc-beethoven-symphony5-bluegrass.ogg",
  },
  {
    category: "Bluegrass",
    composer: "Ludwig van Beethoven",
    title: "Für Elise",
    src: "/audio/poc/poc-beethoven-fur-elise-bluegrass.ogg",
  },
  {
    category: "Hip-Hop",
    composer: "Claude Debussy",
    title: "Clair de lune",
    src: "/audio/poc/poc-debussy-clair-de-lune-hiphop.ogg",
  },
  {
    category: "Hip-Hop",
    composer: "Wolfgang Amadeus Mozart",
    title: "Eine kleine Nachtmusik",
    src: "/audio/poc/poc-mozart-eine-kleine-nachtmusik-hiphop.ogg",
  },
  {
    category: "Hip-Hop",
    composer: "Wolfgang Amadeus Mozart",
    title: "Sonata No. 11: Alla Turca",
    src: "/audio/poc/poc-mozart-sonata11-alla-turca-hiphop.ogg",
  },
  {
    category: "Hip-Hop",
    composer: "Johann Sebastian Bach",
    title: "Toccata and Fugue in D minor",
    src: "/audio/poc/poc-bach-toccata-fugue-bwv565-hiphop.ogg",
  },
  {
    category: "Hip-Hop",
    composer: "Johann Sebastian Bach",
    title: "Cello Suite No. 1: Prelude",
    src: "/audio/poc/poc-bach-cello-suite1-prelude-hiphop.ogg",
  },
  {
    category: "Hip-Hop",
    composer: "Ludwig van Beethoven",
    title: "Symphony No. 5",
    src: "/audio/poc/poc-beethoven-symphony5-hiphop.ogg",
  },
  {
    category: "Hip-Hop",
    composer: "Ludwig van Beethoven",
    title: "Für Elise",
    src: "/audio/poc/poc-beethoven-fur-elise-hiphop.ogg",
  },
  {
    category: "Country",
    composer: "Claude Debussy",
    title: "Clair de lune",
    src: "/audio/poc/poc-debussy-clair-de-lune-country.ogg",
  },
  {
    category: "Country",
    composer: "Wolfgang Amadeus Mozart",
    title: "Eine kleine Nachtmusik",
    src: "/audio/poc/poc-mozart-eine-kleine-nachtmusik-country.ogg",
  },
  {
    category: "Country",
    composer: "Wolfgang Amadeus Mozart",
    title: "Sonata No. 11: Alla Turca",
    src: "/audio/poc/poc-mozart-sonata11-alla-turca-country.ogg",
  },
  {
    category: "Country",
    composer: "Johann Sebastian Bach",
    title: "Toccata and Fugue in D minor",
    src: "/audio/poc/poc-bach-toccata-fugue-bwv565-country.ogg",
  },
  {
    category: "Country",
    composer: "Johann Sebastian Bach",
    title: "Cello Suite No. 1: Prelude",
    src: "/audio/poc/poc-bach-cello-suite1-prelude-country.ogg",
  },
  {
    category: "Country",
    composer: "Ludwig van Beethoven",
    title: "Symphony No. 5",
    src: "/audio/poc/poc-beethoven-symphony5-country.ogg",
  },
  {
    category: "Country",
    composer: "Ludwig van Beethoven",
    title: "Für Elise",
    src: "/audio/poc/poc-beethoven-fur-elise-country.ogg",
  },
] as const;

const AppStateContext = createContext<AppStateValue | null>(null);

export function AppState({ children }: { children: React.ReactNode }) {
  const [soundEnabled, setSoundEnabledState] = useState(false);
  const [musicEnabled, setMusicEnabledState] = useState(false);
  const [soundVolume, setSoundVolumeState] = useState(0.7);
  const [musicVolume, setMusicVolumeState] = useState(0.35);
  const [musicCategory, setMusicCategoryState] =
    useState<MusicCategory>("Classical Piano");
  const [hapticsEnabled, setHapticsEnabledState] = useState(true);
  const [highContrast, setHighContrastState] = useState(false);
  const [reducedMotion, setReducedMotionState] = useState(false);
  const [aiAnimationSpeed, setAiAnimationSpeedState] =
    useState<AiAnimationSpeed>(1);
  const [localRetention, setLocalRetentionState] =
    useState<LocalRetention>(DEFAULT_LOCAL_RETENTION);
  const [boardColor, setBoardColorState] = useState(DEFAULT_BOARD_COLOR);
  const [tileColor, setTileColorState] = useState(DEFAULT_TILE_COLOR);
  const [buttonColor, setButtonColorState] = useState(DEFAULT_BUTTON_COLOR);
  const [stats, setStats] = useState<PlayerStats>(initialStats);
  const [showSplash, setShowSplash] = useState(false);
  const [trackIndex, setTrackIndex] = useState(0);
  const [gameplayActive, setGameplayActive] = useState(false);
  const [preferencePersistenceError, setPreferencePersistenceError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const gameplayWasActiveRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    let splashTimer: number | undefined;
    const timer = window.setTimeout(() => { void (async () => {
      let nativePreferences: Awaited<ReturnType<typeof readNativePreferenceSnapshot>> = null;
      try {
        nativePreferences = await readNativePreferenceSnapshot();
      } catch (error) {
        console.error("Unable to read native preferences", error);
        const message = "Native preferences need recovery. Their rollback copy was preserved and preference editing is disabled.";
        if (!cancelled) setPreferencePersistenceError(message);
        nativePreferences = {};
      }
      if (cancelled) return;
      const getPreference = (key: CompatibilityStorageKey) =>
        nativePreferences === null ? localStorage.getItem(key) : nativePreferences[key] ?? null;
      setSoundEnabledState(getPreference(LOCAL_STORAGE_KEYS.soundEnabled) === "on");
      setMusicEnabledState(getPreference(LOCAL_STORAGE_KEYS.musicEnabled) === "on");
      setBoardColorState(validColor(getPreference(LOCAL_STORAGE_KEYS.boardColor), DEFAULT_BOARD_COLOR));
      setTileColorState(validColor(getPreference(LOCAL_STORAGE_KEYS.tileColor), DEFAULT_TILE_COLOR));
      setButtonColorState(validColor(getPreference(LOCAL_STORAGE_KEYS.buttonColor), DEFAULT_BUTTON_COLOR));
      const savedSoundVolume = getPreference(
        LOCAL_STORAGE_KEYS.soundVolume,
      );
      const savedMusicVolume = getPreference(
        LOCAL_STORAGE_KEYS.musicVolume,
      );
      const parsedSoundVolume = Number(savedSoundVolume);
      const parsedMusicVolume = Number(savedMusicVolume);
      if (
        savedSoundVolume !== null &&
        Number.isFinite(parsedSoundVolume) &&
        parsedSoundVolume >= 0 &&
        parsedSoundVolume <= 1
      )
        setSoundVolumeState(parsedSoundVolume);
      if (
        savedMusicVolume !== null &&
        Number.isFinite(parsedMusicVolume) &&
        parsedMusicVolume >= 0 &&
        parsedMusicVolume <= 1
      )
        setMusicVolumeState(parsedMusicVolume);
      const savedCategory = getPreference(LOCAL_STORAGE_KEYS.musicCategory);
      const category = MUSIC_CATEGORIES.includes(savedCategory as MusicCategory)
        ? (savedCategory as MusicCategory)
        : "Classical Piano";
      setMusicCategoryState(category);
      setHapticsEnabledState(getPreference(LOCAL_STORAGE_KEYS.hapticsEnabled) !== "off");
      setHighContrastState(getPreference(LOCAL_STORAGE_KEYS.highContrast) === "on");
      const savedReducedMotion = getPreference(LOCAL_STORAGE_KEYS.reducedMotion);
      setReducedMotionState(
        savedReducedMotion === null
          ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
          : savedReducedMotion === "on",
      );
      const savedAiSpeed = getPreference(LOCAL_STORAGE_KEYS.aiAnimationSpeed);
      setAiAnimationSpeedState(
        savedAiSpeed === "2" || savedAiSpeed === "4"
          ? Number(savedAiSpeed) as 2 | 4
          : savedAiSpeed === "instant"
            ? "instant"
            : 1,
      );
      const retention = parseLocalRetention(getPreference(LOCAL_STORAGE_KEYS.localRetention));
      setLocalRetentionState(retention);
      void pruneExpiredCompletedGames(retention).catch((error: unknown) => {
        console.error("Unable to apply local retention policy", error);
      });
      const matchingTracks = MUSIC_TRACKS.map((track, index) => ({
        track,
        index,
      })).filter(({ track }) => track.category === category);
      setTrackIndex(
        matchingTracks[Math.floor(Math.random() * matchingTracks.length)]!
          .index,
      );
      const savedStats = localStorage.getItem(LOCAL_STORAGE_KEYS.wordSlideStats);
      if (savedStats) {
        try {
          setStats(normalizeStats(JSON.parse(savedStats)));
        } catch {
          localStorage.removeItem(LOCAL_STORAGE_KEYS.wordSlideStats);
        }
      }
      try {
        const splashSeen = sessionStorage.getItem(SESSION_STORAGE_KEYS.splashSeen) === "true";
        if (!splashSeen) {
          sessionStorage.setItem(SESSION_STORAGE_KEYS.splashSeen, "true");
          setShowSplash(true);
          splashTimer = window.setTimeout(() => setShowSplash(false), 10_000);
        }
      } catch {
        setShowSplash(true);
        splashTimer = window.setTimeout(() => setShowSplash(false), 10_000);
      }
    })(); }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (splashTimer !== undefined) window.clearTimeout(splashTimer);
    };
  }, []);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = musicVolume;
    if (
      musicEnabled &&
      gameplayActive &&
      document.visibilityState === "visible"
    ) {
      void audio.play().catch(() => undefined);
    } else audio.pause();
  }, [gameplayActive, musicEnabled, musicVolume, trackIndex]);

  useEffect(() => {
    if (gameplayActive && !gameplayWasActiveRef.current) {
      const matchingTracks = MUSIC_TRACKS.map((track, index) => ({
        track,
        index,
      })).filter(({ track }) => track.category === musicCategory);
      setTrackIndex(
        matchingTracks[Math.floor(Math.random() * matchingTracks.length)]!
          .index,
      );
    }
    gameplayWasActiveRef.current = gameplayActive;
  }, [gameplayActive, musicCategory]);

  useEffect(() => {
    const syncPlaybackWithVisibility = () => {
      const audio = audioRef.current;
      if (!audio) return;
      if (document.visibilityState === "hidden") {
        audio.pause();
      } else if (musicEnabled && gameplayActive) {
        void audio.play().catch(() => undefined);
      }
    };
    const pauseForPageHide = () => audioRef.current?.pause();

    document.addEventListener("visibilitychange", syncPlaybackWithVisibility);
    window.addEventListener("pagehide", pauseForPageHide);
    window.addEventListener("pageshow", syncPlaybackWithVisibility);
    return () => {
      document.removeEventListener(
        "visibilitychange",
        syncPlaybackWithVisibility,
      );
      window.removeEventListener("pagehide", pauseForPageHide);
      window.removeEventListener("pageshow", syncPlaybackWithVisibility);
    };
  }, [gameplayActive, musicEnabled]);

  const advanceTrack = () => {
    const matching = MUSIC_TRACKS.map((track, index) => ({
      track,
      index,
    })).filter(
      ({ track, index }) =>
        track.category === musicCategory && index !== trackIndex,
    );
    if (matching.length > 0) {
      setTrackIndex(
        matching[Math.floor(Math.random() * matching.length)]!.index,
      );
      return;
    }
    const audio = audioRef.current;
    if (audio) {
      audio.currentTime = 0;
      if (musicEnabled && gameplayActive) {
        void audio.play().catch(() => undefined);
      }
    }
  };

  const commitPreferences = (writes: PreferenceWrite[], apply: () => void) => {
    if (preferencePersistenceError) return;
    void writeNativePreferences(writes).then(() => {
      for (const write of writes) localStorage.setItem(write.key, write.raw);
      apply();
    }).catch((error: unknown) => {
      console.error("Unable to save native preference", error);
      const message = "A preference could not be saved. Existing values were preserved and preference editing is disabled.";
      setPreferencePersistenceError(message);
    });
  };

  const setSoundEnabled = (enabled: boolean) => {
    commitPreferences(
      [{ key: LOCAL_STORAGE_KEYS.soundEnabled, value: enabled, raw: enabled ? "on" : "off" }],
      () => setSoundEnabledState(enabled),
    );
  };

  const setMusicEnabled = (enabled: boolean) => {
    commitPreferences(
      [{ key: LOCAL_STORAGE_KEYS.musicEnabled, value: enabled, raw: enabled ? "on" : "off" }],
      () => setMusicEnabledState(enabled),
    );
  };

  const setSoundVolume = (volume: number) => {
    const next = Math.min(1, Math.max(0, volume));
    commitPreferences(
      [{ key: LOCAL_STORAGE_KEYS.soundVolume, value: next, raw: String(next) }],
      () => setSoundVolumeState(next),
    );
  };

  const setMusicVolume = (volume: number) => {
    const next = Math.min(1, Math.max(0, volume));
    commitPreferences(
      [{ key: LOCAL_STORAGE_KEYS.musicVolume, value: next, raw: String(next) }],
      () => setMusicVolumeState(next),
    );
  };

  const setMusicCategory = (category: MusicCategory) => {
    commitPreferences(
      [{ key: LOCAL_STORAGE_KEYS.musicCategory, value: category, raw: category }],
      () => {
        setMusicCategoryState(category);
        const matching = MUSIC_TRACKS.map((track, index) => ({
          track,
          index,
        })).filter(({ track }) => track.category === category);
        setTrackIndex(matching[Math.floor(Math.random() * matching.length)]!.index);
      },
    );
  };
  const setHapticsEnabled = (enabled: boolean) => {
    commitPreferences(
      [{ key: LOCAL_STORAGE_KEYS.hapticsEnabled, value: enabled, raw: enabled ? "on" : "off" }],
      () => setHapticsEnabledState(enabled),
    );
  };
  const setHighContrast = (enabled: boolean) => {
    commitPreferences(
      [{ key: LOCAL_STORAGE_KEYS.highContrast, value: enabled, raw: enabled ? "on" : "off" }],
      () => setHighContrastState(enabled),
    );
  };
  const setReducedMotion = (enabled: boolean) => {
    commitPreferences(
      [{ key: LOCAL_STORAGE_KEYS.reducedMotion, value: enabled, raw: enabled ? "on" : "off" }],
      () => setReducedMotionState(enabled),
    );
  };
  const setAiAnimationSpeed = (speed: AiAnimationSpeed) => {
    commitPreferences(
      [{ key: LOCAL_STORAGE_KEYS.aiAnimationSpeed, value: speed, raw: String(speed) }],
      () => setAiAnimationSpeedState(speed),
    );
  };
  const setLocalRetention = (retention: LocalRetention) => {
    commitPreferences(
      [{ key: LOCAL_STORAGE_KEYS.localRetention, value: retention, raw: String(retention) }],
      () => {
        setLocalRetentionState(retention);
        void pruneExpiredCompletedGames(retention).catch((error: unknown) => {
          console.error("Unable to apply local retention policy", error);
        });
      },
    );
  };
  const saveThemeColor = (key: CompatibilityStorageKey, setter: (color: string) => void) => (color: string) => {
    const next = validColor(color, "#000000");
    commitPreferences([{ key, value: next, raw: next }], () => setter(next));
  };
  const setBoardColor = saveThemeColor(LOCAL_STORAGE_KEYS.boardColor, setBoardColorState);
  const setTileColor = saveThemeColor(LOCAL_STORAGE_KEYS.tileColor, setTileColorState);
  const setButtonColor = saveThemeColor(LOCAL_STORAGE_KEYS.buttonColor, setButtonColorState);
  const resetThemeColors = () => {
    commitPreferences([
      { key: LOCAL_STORAGE_KEYS.boardColor, value: DEFAULT_BOARD_COLOR, raw: DEFAULT_BOARD_COLOR },
      { key: LOCAL_STORAGE_KEYS.tileColor, value: DEFAULT_TILE_COLOR, raw: DEFAULT_TILE_COLOR },
      { key: LOCAL_STORAGE_KEYS.buttonColor, value: DEFAULT_BUTTON_COLOR, raw: DEFAULT_BUTTON_COLOR },
    ], () => {
      setBoardColorState(DEFAULT_BOARD_COLOR);
      setTileColorState(DEFAULT_TILE_COLOR);
      setButtonColorState(DEFAULT_BUTTON_COLOR);
    });
  };

  const setMusicTimeRemaining = useCallback(
    (remainingMs: number, startingMs: number) => {
      const audio = audioRef.current;
      if (!audio) return;
      applyMusicPlaybackRate(
        audio,
        musicPlaybackRate(remainingMs, startingMs, musicCategory),
      );
    },
    [musicCategory],
  );

  const recordRound = (
    score: number,
    words: number,
    milestones: number,
    mode: AccomplishmentMode,
    longestWord: string,
    wordLengths: number[],
    boardCompleted: boolean,
  ) => {
    setStats((current) => {
      const currentMode = current.byMode[mode];
      const next = {
        roundsPlayed: current.roundsPlayed + 1,
        totalScore: current.totalScore + score,
        bestScore: Math.max(current.bestScore, score),
        totalWords: current.totalWords + words,
        totalMilestones: current.totalMilestones + milestones,
        trophyWordLengths: [...new Set([...current.trophyWordLengths, ...wordLengths.filter((length) => length >= 5 && length <= 11)])].sort((a, b) => a - b),
        boardCompleted: current.boardCompleted || boardCompleted,
        byMode: {
          ...current.byMode,
          [mode]: {
            gamesPlayed: currentMode.gamesPlayed + 1,
            totalScore: currentMode.totalScore + score,
            bestScore: Math.max(currentMode.bestScore, score),
            totalWords: currentMode.totalWords + words,
            longestWord: longestWord.length > currentMode.longestWord.length
              ? longestWord.toUpperCase()
              : currentMode.longestWord,
          },
        },
      };
      localStorage.setItem(LOCAL_STORAGE_KEYS.wordSlideStats, JSON.stringify(next));
      return next;
    });
  };

  const resetStats = () => {
    setStats(initialStats);
    localStorage.setItem(LOCAL_STORAGE_KEYS.wordSlideStats, JSON.stringify(initialStats));
  };

  return (
    <AppStateContext.Provider
      value={{
        preferencePersistenceError,
        soundEnabled,
        musicEnabled,
        soundVolume,
        musicVolume,
        musicCategory,
        hapticsEnabled,
        highContrast,
        reducedMotion,
        aiAnimationSpeed,
        localRetention,
        boardColor,
        tileColor,
        buttonColor,
        setSoundEnabled,
        setMusicEnabled,
        setSoundVolume,
        setMusicVolume,
        setMusicCategory,
        setHapticsEnabled,
        setHighContrast,
        setReducedMotion,
        setAiAnimationSpeed,
        setLocalRetention,
        setBoardColor,
        setTileColor,
        setButtonColor,
        resetThemeColors,
        setGameplayActive,
        setMusicTimeRemaining,
        stats,
        recordRound,
        resetStats,
      }}
    >
      <div
        className="contents"
        data-high-contrast={highContrast ? "true" : "false"}
        data-reduced-motion={reducedMotion ? "true" : "false"}
        style={{
          "--game-board-color": boardColor,
          "--game-tile-color": tileColor,
          "--game-tile-text": contrastColor(tileColor),
          "--game-button-color": buttonColor,
          "--game-button-text": contrastColor(buttonColor),
        } as React.CSSProperties}
      >
      <audio
        ref={audioRef}
        src={MUSIC_TRACKS[trackIndex].src}
        onEnded={advanceTrack}
        preload="metadata"
      />
      {showSplash && (
        <div className="splash-screen fixed inset-0 z-[100] grid place-items-center overflow-hidden bg-white" aria-label="Tinesty">
          <div className="splash-logo" aria-hidden="true">
            <div className="splash-logo-composition">
              <div className="splash-logo-coin-stage">
                <div className="splash-logo-coin">
                  <div className="splash-logo-tile">
                    {Array.from({ length: 21 }, (_, layer) => (
                      <div
                        key={layer}
                        className="splash-logo-depth-layer"
                        style={{
                          transform: `translateZ(calc(var(--splash-tile-depth) * ${layer / 20 - 0.5}))`,
                        }}
                      />
                    ))}
                    <div className="splash-logo-face splash-logo-face-front">
                      <span>T</span>
                    </div>
                    <div className="splash-logo-face splash-logo-face-back">
                      <span>T</span>
                    </div>
                  </div>
                </div>
              </div>
              <span className="splash-logo-word">Tinesty</span>
            </div>
          </div>
        </div>
      )}
      <AppShell>{children}</AppShell>
      </div>
    </AppStateContext.Provider>
  );
}

export function useAppState() {
  const value = useContext(AppStateContext);
  if (!value) throw new Error("useAppState must be used inside AppState");
  return value;
}
