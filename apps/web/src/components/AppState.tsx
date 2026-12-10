"use client";

import Link from "next/link";
import { ApiStatus } from "@/components/ApiStatus";
import { TinestyMark } from "@/components/TinestyMark";
import { usePathname, useRouter } from "next/navigation";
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
  soundEnabled: boolean;
  musicEnabled: boolean;
  soundVolume: number;
  musicVolume: number;
  musicCategory: MusicCategory;
  setSoundEnabled: (enabled: boolean) => void;
  setMusicEnabled: (enabled: boolean) => void;
  setSoundVolume: (volume: number) => void;
  setMusicVolume: (volume: number) => void;
  setMusicCategory: (category: MusicCategory) => void;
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

const NAV_ITEMS = [
  { href: "/leaderboard", label: "Leaderboard", icon: "medal" },
  { href: "/settings", label: "Settings", icon: "settings" },
] as const;

function NavigationIcon({
  icon,
}: {
  icon: (typeof NAV_ITEMS)[number]["icon"];
}) {
  if (icon === "medal")
    return (
      <>
        <path d="m8 3 4 7 4-7" />
        <circle cx="12" cy="15" r="5" />
        <path d="m9.5 19.3-1 2.7 3.5-1 3.5 1-1-2.7" />
      </>
    );
  return (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-2.83 2.83-.06-.06a1.7 1.7 0 0 0-1.88-.34 1.7 1.7 0 0 0-1.03 1.56V21h-4v-.08A1.7 1.7 0 0 0 8.94 19.4a1.7 1.7 0 0 0-1.88.34l-.06.06-2.83-2.83.06-.06A1.7 1.7 0 0 0 4.57 15 1.7 1.7 0 0 0 3 14H3v-4h.08A1.7 1.7 0 0 0 4.6 8.94a1.7 1.7 0 0 0-.34-1.88L4.2 7l2.83-2.83.06.06A1.7 1.7 0 0 0 9 4.57 1.7 1.7 0 0 0 10 3V3h4v.08a1.7 1.7 0 0 0 1.06 1.52 1.7 1.7 0 0 0 1.88-.34L17 4.2 19.83 7l-.06.06A1.7 1.7 0 0 0 19.43 9 1.7 1.7 0 0 0 21 10h.08v4H21A1.7 1.7 0 0 0 19.4 15Z" />
    </>
  );
}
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
  const router = useRouter();
  const pathname = usePathname();
  const [soundEnabled, setSoundEnabledState] = useState(false);
  const [musicEnabled, setMusicEnabledState] = useState(false);
  const [soundVolume, setSoundVolumeState] = useState(0.7);
  const [musicVolume, setMusicVolumeState] = useState(0.35);
  const [musicCategory, setMusicCategoryState] =
    useState<MusicCategory>("Classical Piano");
  const [boardColor, setBoardColorState] = useState(DEFAULT_BOARD_COLOR);
  const [tileColor, setTileColorState] = useState(DEFAULT_TILE_COLOR);
  const [buttonColor, setButtonColorState] = useState(DEFAULT_BUTTON_COLOR);
  const [stats, setStats] = useState<PlayerStats>(initialStats);
  const [showSplash, setShowSplash] = useState(false);
  const [trackIndex, setTrackIndex] = useState(0);
  const [gameplayActive, setGameplayActive] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  const gameplayWasActiveRef = useRef(false);

  useEffect(() => {
    let splashTimer: number | undefined;
    const timer = window.setTimeout(() => {
      setSoundEnabledState(localStorage.getItem("word-shuffle:sound") === "on");
      setMusicEnabledState(localStorage.getItem("word-shuffle:music") === "on");
      setBoardColorState(validColor(localStorage.getItem("word-slide:board-color"), DEFAULT_BOARD_COLOR));
      setTileColorState(validColor(localStorage.getItem("word-slide:tile-color"), DEFAULT_TILE_COLOR));
      setButtonColorState(validColor(localStorage.getItem("word-slide:button-color"), DEFAULT_BUTTON_COLOR));
      const savedSoundVolume = localStorage.getItem(
        "word-shuffle:sound-volume",
      );
      const savedMusicVolume = localStorage.getItem(
        "word-shuffle:music-volume",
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
      const savedCategory = localStorage.getItem("word-shuffle:music-category");
      const category = MUSIC_CATEGORIES.includes(savedCategory as MusicCategory)
        ? (savedCategory as MusicCategory)
        : "Classical Piano";
      setMusicCategoryState(category);
      const matchingTracks = MUSIC_TRACKS.map((track, index) => ({
        track,
        index,
      })).filter(({ track }) => track.category === category);
      setTrackIndex(
        matchingTracks[Math.floor(Math.random() * matchingTracks.length)]!
          .index,
      );
      const savedStats = localStorage.getItem("word-shuffle:stats");
      if (savedStats) {
        try {
          setStats(normalizeStats(JSON.parse(savedStats)));
        } catch {
          localStorage.removeItem("word-shuffle:stats");
        }
      }
      try {
        const splashSeen = sessionStorage.getItem("tinesty:splash-seen") === "true";
        if (!splashSeen) {
          sessionStorage.setItem("tinesty:splash-seen", "true");
          setShowSplash(true);
          splashTimer = window.setTimeout(() => setShowSplash(false), 10_000);
        }
      } catch {
        setShowSplash(true);
        splashTimer = window.setTimeout(() => setShowSplash(false), 10_000);
      }
    }, 0);
    return () => {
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

  const setSoundEnabled = (enabled: boolean) => {
    setSoundEnabledState(enabled);
    localStorage.setItem("word-shuffle:sound", enabled ? "on" : "off");
  };

  const setMusicEnabled = (enabled: boolean) => {
    setMusicEnabledState(enabled);
    localStorage.setItem("word-shuffle:music", enabled ? "on" : "off");
  };

  const setSoundVolume = (volume: number) => {
    const next = Math.min(1, Math.max(0, volume));
    setSoundVolumeState(next);
    localStorage.setItem("word-shuffle:sound-volume", String(next));
  };

  const setMusicVolume = (volume: number) => {
    const next = Math.min(1, Math.max(0, volume));
    setMusicVolumeState(next);
    localStorage.setItem("word-shuffle:music-volume", String(next));
  };

  const setMusicCategory = (category: MusicCategory) => {
    setMusicCategoryState(category);
    localStorage.setItem("word-shuffle:music-category", category);
    const matching = MUSIC_TRACKS.map((track, index) => ({
      track,
      index,
    })).filter(({ track }) => track.category === category);
    setTrackIndex(matching[Math.floor(Math.random() * matching.length)]!.index);
  };
  const saveThemeColor = (key: string, setter: (color: string) => void) => (color: string) => {
    const next = validColor(color, "#000000");
    setter(next);
    localStorage.setItem(key, next);
  };
  const setBoardColor = saveThemeColor("word-slide:board-color", setBoardColorState);
  const setTileColor = saveThemeColor("word-slide:tile-color", setTileColorState);
  const setButtonColor = saveThemeColor("word-slide:button-color", setButtonColorState);
  const resetThemeColors = () => {
    setBoardColorState(DEFAULT_BOARD_COLOR);
    setTileColorState(DEFAULT_TILE_COLOR);
    setButtonColorState(DEFAULT_BUTTON_COLOR);
    localStorage.setItem("word-slide:board-color", DEFAULT_BOARD_COLOR);
    localStorage.setItem("word-slide:tile-color", DEFAULT_TILE_COLOR);
    localStorage.setItem("word-slide:button-color", DEFAULT_BUTTON_COLOR);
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
      localStorage.setItem("word-shuffle:stats", JSON.stringify(next));
      return next;
    });
  };

  const resetStats = () => {
    setStats(initialStats);
    localStorage.setItem("word-shuffle:stats", JSON.stringify(initialStats));
  };

  return (
    <AppStateContext.Provider
      value={{
        soundEnabled,
        musicEnabled,
        soundVolume,
        musicVolume,
        musicCategory,
        boardColor,
        tileColor,
        buttonColor,
        setSoundEnabled,
        setMusicEnabled,
        setSoundVolume,
        setMusicVolume,
        setMusicCategory,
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
      <nav
        className="fixed inset-x-0 top-0 z-[90] flex items-center border-b border-zinc-800 bg-zinc-950/95 px-3 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] text-zinc-300 backdrop-blur"
        aria-label="Main navigation"
      >
        <Link
          href="/"
          aria-label="Home"
          title="Home"
          aria-current={pathname === "/" ? "page" : undefined}
          className={`grid size-11 place-items-center rounded-xl transition ${pathname === "/" ? "ring-2 ring-violet-400" : "hover:ring-2 hover:ring-zinc-600"}`}
        >
          <TinestyMark compact />
        </Link>
        {pathname !== "/" && (
          <button
            type="button"
            aria-label="Back one screen"
            title="Back"
            onClick={() => window.history.length > 1 ? router.back() : router.push("/")}
            className="ml-2 grid size-11 place-items-center rounded-xl text-zinc-300 transition hover:bg-zinc-800 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
          >
            <svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m15 18-6-6 6-6" />
              <path d="M9 12h10" />
            </svg>
          </button>
        )}
        <div className="ml-auto flex items-center gap-3">
          {NAV_ITEMS.map((item) => {
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-label={item.label}
                title={item.label}
                aria-current={active ? "page" : undefined}
                className={`relative grid size-11 place-items-center rounded-xl transition ${active ? "bg-violet-600 text-white" : "text-zinc-400 hover:bg-zinc-800 hover:text-white"}`}
              >
                <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <NavigationIcon icon={item.icon} />
                </svg>
                {item.icon === "settings" && <ApiStatus variant="dot" />}
              </Link>
            );
          })}
        </div>
      </nav>
      {children}
      </div>
    </AppStateContext.Provider>
  );
}

export function useAppState() {
  const value = useContext(AppStateContext);
  if (!value) throw new Error("useAppState must be used inside AppState");
  return value;
}
