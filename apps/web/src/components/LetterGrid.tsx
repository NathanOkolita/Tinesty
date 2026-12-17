"use client";

import {
  COLS,
  computeGameScore,
  computeValidWordCells,
  ROWS,
  scoreWordLength,
} from "@/lib/wordHighlight";
import { GAME_DICTIONARY_VERSION, loadGameWordSet } from "@/lib/gameDictionary";
import { analyzeBoardPotential } from "@/lib/boardPotential";
import { invalidateGameAttempt, reserveGameAttempt } from "@/lib/gameAttempts";
import { recordCompletedGameForInterstitial } from "@/lib/interstitialAds";
import { InterstitialAdPlaceholder } from "@/components/InterstitialAdPlaceholder";
import { triggerWordHaptic } from "@/lib/haptics";
import { LOCAL_STORAGE_KEYS } from "@/lib/storageCompatibility";
import { GamePaceToggle, type GamePace } from "@/components/GamePaceToggle";
import { useLocalGameSession } from "@/components/useLocalGameSession";
import { useLocalProfiles } from "@/components/LocalProfiles";
import { useLocalCareerResult } from "@/components/useLocalCareerResult";
import {
  resumeWordSlideStandardSession,
  validateWordSlideStandardSession,
  WORD_SLIDE_STANDARD_RULES_VERSION,
  WORD_SLIDE_STANDARD_SAVE_KEY,
  wordSlideStandardSaveStatus,
  type WordSlideStandardSession,
} from "@/lib/wordSlideStandardSession";
import {
  advanceWordMilestones,
  WORD_MILESTONE_THRESHOLDS,
} from "@/lib/milestones";
import { useAppState } from "@/components/AppState";
import {
  type CSSProperties,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";

const VOWELS = "AEIOU";
const KIDS_RANDOM_VOWELS = "AIOU";
const CONSONANTS = "BCDFGHJKLMNPQRSTVWXYZ";
type KidsTileProfile = {
  shape: "circle" | "square" | "triangle" | "star" | "diamond";
  color: "vowel" | "orange" | "yellow" | "purple" | "pink";
};

export type GameDifficulty = "easy" | "medium" | "hard" | "kids";

const DIFFICULTIES: Record<
  GameDifficulty,
  { label: string; rows: number; cols: number; letterCount: number; vowelCount: number; emptyCount: number }
> = {
  easy: { label: "Easy", rows: ROWS, cols: COLS, letterCount: 30, vowelCount: 12, emptyCount: 47 },
  medium: { label: "Medium", rows: ROWS, cols: COLS, letterCount: 40, vowelCount: 14, emptyCount: 37 },
  hard: { label: "Hard", rows: ROWS, cols: COLS, letterCount: 50, vowelCount: 15, emptyCount: 27 },
  kids: { label: "Kids", rows: 5, cols: 5, letterCount: 12, vowelCount: 6, emptyCount: 13 },
};

type Cell = string | null;

function shuffleInPlace<T>(items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

function randomVowel(): string {
  return VOWELS[Math.floor(Math.random() * VOWELS.length)]!;
}

function randomConsonant(): string {
  return CONSONANTS[Math.floor(Math.random() * CONSONANTS.length)]!;
}

function createInitialGrid(difficulty: GameDifficulty): Cell[][] {
  const { rows, cols, letterCount, vowelCount } = DIFFICULTIES[difficulty];
  const consonantCount = letterCount - vowelCount;
  const vowels = difficulty === "kids"
    ? ["E", "E", ...Array.from({ length: vowelCount - 2 }, () => KIDS_RANDOM_VOWELS[Math.floor(Math.random() * KIDS_RANDOM_VOWELS.length)]!)]
    : Array.from({ length: vowelCount }, randomVowel);
  const letters: Cell[] = [
    ...vowels,
    ...Array.from({ length: consonantCount }, randomConsonant),
  ];
  shuffleInPlace(letters);
  const total = rows * cols;
  const indices = shuffleInPlace(Array.from({ length: total }, (_, i) => i));

  const flat: Cell[] = Array(total).fill(null);
  for (let i = 0; i < letterCount; i++) {
    flat[indices[i]!] = letters[i]!;
  }

  const grid: Cell[][] = [];
  for (let r = 0; r < rows; r++) {
    const row: Cell[] = [];
    for (let c = 0; c < cols; c++) {
      row.push(flat[r * cols + c]!);
    }
    grid.push(row);
  }
  return grid;
}

/** Deterministic empty board — same on server and client (avoids Math.random hydration mismatch). */
function createEmptyGrid(difficulty: GameDifficulty = "medium"): Cell[][] {
  const { rows, cols } = DIFFICULTIES[difficulty];
  return Array.from({ length: rows }, () =>
    Array<Cell>(cols).fill(null),
  );
}

const ORTHO_DIRS: readonly [number, number][] = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

const posKey = (r: number, c: number) => `${r},${c}`;

/** BFS: orthogonal path through empty cells from letter (sr,sc) to empty (tr,tc). */
function findClearPath(
  g: Cell[][],
  sr: number,
  sc: number,
  tr: number,
  tc: number,
): [number, number][] | null {
  if (g[sr]?.[sc] === null || g[sr]?.[sc] === undefined) return null;
  if (g[tr]?.[tc] !== null) return null;
  if (sr === tr && sc === tc) return null;

  const q: [number, number][] = [[sr, sc]];
  const came = new Map<string, string | null>();
  came.set(posKey(sr, sc), null);
  const seen = new Set<string>([posKey(sr, sc)]);
  let head = 0;

  while (head < q.length) {
    const [r, c] = q[head++]!;
    if (r === tr && c === tc) {
      const path: [number, number][] = [];
      let cur: string | null = posKey(tr, tc);
      while (cur) {
        const [pr, pc] = cur.split(",").map(Number) as [number, number];
        path.push([pr, pc]);
        cur = came.get(cur) ?? null;
      }
      path.reverse();
      return path;
    }
    for (const [dr, dc] of ORTHO_DIRS) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= g.length || nc < 0 || nc >= (g[nr]?.length ?? 0)) continue;
      const k = posKey(nr, nc);
      if (seen.has(k)) continue;
      if (g[nr]![nc] !== null) continue;
      seen.add(k);
      came.set(k, posKey(r, c));
      q.push([nr, nc]);
    }
  }
  return null;
}

function applySlideAlongPath(g: Cell[][], path: [number, number][]): Cell[][] {
  if (path.length < 2) return g;
  const next = g.map((row) => [...row]);
  const [sr, sc] = path[0]!;
  const letter = next[sr]![sc]!;
  for (const [r, c] of path) {
    next[r]![c] = null;
  }
  const [tr, tc] = path[path.length - 1]!;
  next[tr]![tc] = letter;
  return next;
}

function maybeSlideLetterToEmpty(
  g: Cell[][],
  sr: number,
  sc: number,
  tr: number,
  tc: number,
): Cell[][] | null {
  const path = findClearPath(g, sr, sc, tr, tc);
  if (!path || path.length < 2) return null;
  return applySlideAlongPath(g, path);
}

/** Furthest empty cell reachable in a straight line along (dr, dc). */
function furthestStraightEmpty(
  g: Cell[][],
  sr: number,
  sc: number,
  dr: number,
  dc: number,
): [number, number] | null {
  let r = sr + dr;
  let c = sc + dc;
  let last: [number, number] | null = null;
  while (r >= 0 && r < g.length && c >= 0 && c < (g[r]?.length ?? 0)) {
    if (g[r]![c] !== null) break;
    last = [r, c];
    r += dr;
    c += dc;
  }
  return last;
}

function cloneGrid(g: Cell[][]): Cell[][] {
  return g.map((row) => [...row]);
}

const ROUND_MS = 2 * 60 * 1000;
const CASUAL_POST_LIMIT_MS = 10 * 60 * 1000;
const MILESTONE_BONUS_MS = 20 * 1000;
const REPLAY_SPEED = 4;
const END_CELEBRATION_PHRASES = [
  "Good job",
  "Great",
  "You did it",
  "Nice",
  "Spectacular",
  "Amazing",
  "You should turn pro",
  "Incredible",
  "Woot Woot",
  "Time to dance",
  "Clap Clap",
  "Wow",
  "Oh Wow",
  "Woohoo",
  "Congratulations",
  "Oh Yeah",
  "Sweet",
  "Wonderful",
  "Im so proud",
  "Outstanding",
  "Cool beans",
] as const;
const apiBase = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");
const shareBase = process.env.NEXT_PUBLIC_SHARE_BASE_URL?.replace(/\/$/, "");

type Position = { r: number; c: number };
type RecordedMove = {
  from: Position;
  to: Position;
  elapsedMs: number;
};

type LeaderboardEntry = {
  id: string;
  playerAlias: string;
  score: number;
  wordCount: number;
};

type PostedBoardSummary = {
  id: string;
  playerAlias: string;
  score: number;
  wordCount: number;
};

function developmentPlayerKey(): string {
  const storageKey = LOCAL_STORAGE_KEYS.developmentPlayerKey;
  const current = localStorage.getItem(storageKey);
  if (current) return current;
  const next = crypto.randomUUID();
  localStorage.setItem(storageKey, next);
  return next;
}

function playTileSound(volume: number) {
  playSoundFile("/audio/tile-move.wav", volume);
}

function playCheerSound(volume: number) {
  playSoundFile("/audio/word-cheer.wav", volume);
}

function playSoundFile(src: string, volume: number) {
  const audio = new Audio(src);
  audio.preload = "auto";
  audio.volume = Math.min(1, Math.max(0, volume));
  void audio.play().catch(() => {
    // Optional audio must never interrupt gameplay.
  });
}

function runKey(run: { word: string; cells: [number, number][] }) {
  return `${run.word}:${run.cells.map(([r, c]) => `${r},${c}`).join(";")}`;
}

function formatTime(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

function kidsTileProfile(letter: string): KidsTileProfile {
  if (VOWELS.includes(letter)) return { shape: "circle", color: "vowel" };
  if ("BCDFG".includes(letter)) return { shape: "diamond", color: "orange" };
  // M appears in both requested groups; the first listed group takes priority.
  if ("HJKLM".includes(letter)) return { shape: "star", color: "yellow" };
  if ("NPQR".includes(letter)) return { shape: "triangle", color: "purple" };
  return { shape: "square", color: "pink" };
}

export function LetterGrid() {
  const { activePlayer } = useLocalProfiles();
  const {
    soundEnabled,
    soundVolume,
    hapticsEnabled,
    recordRound,
    stats,
    setGameplayActive,
    setMusicTimeRemaining,
  } = useAppState();
  const [difficulty, setDifficulty] = useState<GameDifficulty>("medium");
  const [pace, setPace] = useState<GamePace>("timed");
  const [grid, setGrid] = useState<Cell[][]>(() => createEmptyGrid());
  const [snapshot, setSnapshot] = useState<Cell[][]>(() => createEmptyGrid());
  const [selected, setSelected] = useState<{ r: number; c: number } | null>(
    null,
  );
  const [wordSet, setWordSet] = useState<Set<string> | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [wasStopped, setWasStopped] = useState(false);
  const [remainingMs, setRemainingMs] = useState(ROUND_MS);
  const [boardCompleted, setBoardCompleted] = useState(false);
  const [roundSnapshotLocked, setRoundSnapshotLocked] = useState(false);
  const [moves, setMoves] = useState<RecordedMove[]>([]);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [discoveredWordRuns, setDiscoveredWordRuns] = useState<string[]>([]);
  const [recordedStats, setRecordedStats] = useState(false);
  const [isReplaying, setIsReplaying] = useState(false);
  const [milestonesEarned, setMilestonesEarned] = useState(0);
  const [postedBoardId, setPostedBoardId] = useState<string | null>(null);
  const [boardMessage, setBoardMessage] = useState<string | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [publishedBoard, setPublishedBoard] = useState<PostedBoardSummary | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [postingEligible, setPostingEligible] = useState(true);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [preparingGame, setPreparingGame] = useState(false);
  const [newRecords, setNewRecords] = useState<string[]>([]);
  const [wordCelebration, setWordCelebration] = useState<string | null>(null);
  const [bonusAnimationKey, setBonusAnimationKey] = useState(0);
  const [animatedBonusSeconds, setAnimatedBonusSeconds] = useState(20);
  const [endCelebrationKey, setEndCelebrationKey] = useState(0);
  const [showInterstitial, setShowInterstitial] = useState(false);
  const [celebrationFrame, setCelebrationFrame] = useState(0);
  const [celebrationPhrase, setCelebrationPhrase] = useState<string>(
    END_CELEBRATION_PHRASES[0],
  );
  const elapsedMsRef = useRef(0);
  const milestonesRef = useRef(0);
  const replayTimersRef = useRef<number[]>([]);
  const recordedStatsRef = useRef(false);
  const discoveredWordRunsRef = useRef<Set<string>>(new Set());
  const celebratedRoundRef = useRef(false);

  const standardSession = useMemo<WordSlideStandardSession | null>(() => {
    if (difficulty === "kids" || !roundSnapshotLocked) return null;
    const completed = boardCompleted || (pace === "timed" && remainingMs === 0);
    return {
      rulesVersion: WORD_SLIDE_STANDARD_RULES_VERSION,
      difficulty,
      pace,
      grid: cloneGrid(grid),
      initialGrid: cloneGrid(snapshot),
      moves: moves.map((move) => ({
        from: { ...move.from },
        to: { ...move.to },
        elapsedMs: move.elapsedMs,
      })),
      remainingMs,
      elapsedMs,
      milestonesEarned,
      discoveredWordRuns: [...discoveredWordRuns].sort(),
      status: completed ? "completed" : isPlaying ? "playing" : "stopped",
      boardCompleted,
      recordedStats,
      postingEligible,
      attemptId,
      postedBoardId,
    };
  }, [attemptId, boardCompleted, difficulty, discoveredWordRuns, elapsedMs, grid, isPlaying, milestonesEarned, moves, pace, postedBoardId, postingEligible, recordedStats, remainingMs, roundSnapshotLocked, snapshot]);
  const {
    savedGame: savedStandardSession,
    ready: standardSaveReady,
    error: standardSaveError,
  } = useLocalGameSession({
    gameId: "word-slide",
    saveKey: WORD_SLIDE_STANDARD_SAVE_KEY,
    rulesVersion: WORD_SLIDE_STANDARD_RULES_VERSION,
    game: standardSession,
    validate: validateWordSlideStandardSession,
    status: wordSlideStandardSaveStatus,
    progressLabel: standardSession ? `${difficulty[0]!.toUpperCase()}${difficulty.slice(1)} · ${pace === "timed" ? "Timed" : "Casual"}` : undefined,
  });
  const hasResumableStandardSession = standardSaveReady
    && savedStandardSession !== null
    && savedStandardSession.status !== "completed"
    && standardSession === null;

  const canMove = isPlaying && (pace === "casual" || remainingMs > 0) && !isReplaying;

  useEffect(() => {
    setGameplayActive(isPlaying);
    return () => setGameplayActive(false);
  }, [isPlaying, setGameplayActive]);

  useEffect(() => {
    setMusicTimeRemaining(remainingMs, ROUND_MS);
  }, [remainingMs, setMusicTimeRemaining]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const next = createInitialGrid("medium");
      setGrid(cloneGrid(next));
      setSnapshot(cloneGrid(next));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(
    () => () => {
      replayTimersRef.current.forEach(window.clearTimeout);
    },
    [],
  );

  useEffect(() => {
    if (bonusAnimationKey === 0) return;
    const timer = window.setTimeout(() => setBonusAnimationKey(0), 2200);
    return () => window.clearTimeout(timer);
  }, [bonusAnimationKey]);

  useEffect(() => {
    if (!wordCelebration) return;
    const timer = window.setTimeout(() => setWordCelebration(null), 1_200);
    return () => window.clearTimeout(timer);
  }, [wordCelebration]);

  useEffect(() => {
    let cancelled = false;
    void loadGameWordSet().then((words) => {
      if (!cancelled) setWordSet(words);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const validWordKeys = useMemo(() => {
    if (!wordSet) return new Set<string>();
    return computeValidWordCells(grid, wordSet);
  }, [grid, wordSet]);

  const liveScore = useMemo(
    () => wordSet ? computeGameScore(grid, wordSet, pace === "casual" ? 0 : remainingMs) : null,
    [grid, pace, remainingMs, wordSet],
  );

  const celebrationCellOrder = useMemo(() => {
    const keys = [...validWordKeys].sort((left, right) => {
      const [leftRow, leftCol] = left.split(",").map(Number);
      const [rightRow, rightCol] = right.split(",").map(Number);
      return leftRow - rightRow || leftCol - rightCol;
    });
    return new Map(keys.map((key, index) => [key, index]));
  }, [validWordKeys]);

  const roundScore = useMemo(() => {
    if (!boardCompleted && (pace === "casual" || remainingMs > 0)) return null;
    return liveScore;
  }, [boardCompleted, liveScore, pace, remainingMs]);

  const careerResult = useMemo(() => {
    if (!roundScore || !attemptId || !postingEligible || difficulty === "kids") return null;
    return {
      gameId: "word-slide",
      completionKey: attemptId,
      won: boardCompleted ? true : null,
      personalBest: { label: "Best score", value: roundScore.finalScore, unit: "points", direction: "max" as const },
      achievementIds: roundScore.allTilesUsed ? ["word-slide:board-completed"] : [],
    };
  }, [attemptId, boardCompleted, difficulty, postingEligible, roundScore]);
  useLocalCareerResult(activePlayer.id, careerResult);

  const boardPotential = useMemo(
    () => wordSet ? analyzeBoardPotential(snapshot, wordSet) : null,
    [snapshot, wordSet],
  );

  useEffect(() => {
    if ((!boardCompleted && (pace === "casual" || remainingMs > 0)) || !roundScore || celebratedRoundRef.current) return;
    celebratedRoundRef.current = true;
    setCelebrationFrame(0);
    setCelebrationPhrase(
      END_CELEBRATION_PHRASES[
        Math.floor(Math.random() * END_CELEBRATION_PHRASES.length)
      ],
    );
    setEndCelebrationKey((current) => current + 1);
    const frameTimer = window.setInterval(() => {
      setCelebrationFrame((current) => {
        const cellCount = celebrationCellOrder.size;
        return cellCount > 0 ? (current + 1) % cellCount : 0;
      });
    }, 120);
    const timer = window.setTimeout(() => {
      setEndCelebrationKey(0);
      setShowInterstitial(recordCompletedGameForInterstitial());
      window.clearInterval(frameTimer);
      if (difficulty === "kids") {
        const next = createInitialGrid("kids");
        setGrid(next);
        setSnapshot(cloneGrid(next));
        setRemainingMs(ROUND_MS);
        setBoardCompleted(false);
        setWordCelebration(null);
        setSelected(null);
        setRoundSnapshotLocked(true);
        setMoves([]);
        setMilestonesEarned(0);
        milestonesRef.current = 0;
        discoveredWordRunsRef.current = wordSet
          ? new Set(computeGameScore(next, wordSet).runs.map(runKey))
          : new Set();
        setDiscoveredWordRuns([...discoveredWordRunsRef.current]);
        elapsedMsRef.current = 0;
        setElapsedMs(0);
        recordedStatsRef.current = false;
        setRecordedStats(false);
        celebratedRoundRef.current = false;
        setPostedBoardId(null);
        setPublishedBoard(null);
        setBoardMessage(null);
        setNewRecords([]);
        setLeaderboard([]);
        setIsPlaying(true);
      }
    }, 10_000);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(frameTimer);
    };
  }, [boardCompleted, celebrationCellOrder, difficulty, pace, remainingMs, roundScore, wordSet]);

  useEffect(() => {
    if (!isPlaying) return;
    const id = window.setInterval(() => {
      elapsedMsRef.current += 1000;
      setElapsedMs(elapsedMsRef.current);
      if (pace === "timed") setRemainingMs((current) => {
        const next = current <= 1000 ? 0 : current - 1000;
        if (next === 0) {
          setIsPlaying(false);
          setSelected(null);
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isPlaying, pace]);

  const handleResetBoard = useCallback(() => {
    setGrid(cloneGrid(snapshot));
    setMoves([]);
    setMilestonesEarned(0);
    milestonesRef.current = 0;
    discoveredWordRunsRef.current = new Set();
    setDiscoveredWordRuns([]);
    elapsedMsRef.current = 0;
    setElapsedMs(0);
    setBoardCompleted(false);
    setWordCelebration(null);
    setPostingEligible(false);
  }, [snapshot]);

  const handleRandomize = useCallback(() => {
    const next = createInitialGrid(difficulty);
    setGrid(next);
    setSnapshot(cloneGrid(next));
    setRemainingMs(ROUND_MS);
    setBoardCompleted(false);
    setWordCelebration(null);
    setIsPlaying(false);
    setRoundSnapshotLocked(false);
    setSelected(null);
    setMoves([]);
    setMilestonesEarned(0);
    milestonesRef.current = 0;
    discoveredWordRunsRef.current = new Set();
    setDiscoveredWordRuns([]);
    elapsedMsRef.current = 0;
    setElapsedMs(0);
    recordedStatsRef.current = false;
    setRecordedStats(false);
    celebratedRoundRef.current = false;
    setEndCelebrationKey(0);
    setPostedBoardId(null);
    setPublishedBoard(null);
    setBoardMessage(null);
    setNewRecords([]);
    setLeaderboard([]);
    setPostingEligible(true);
    setAttemptId(null);
  }, [difficulty]);

  const handleDifficultyChange = useCallback((nextDifficulty: GameDifficulty) => {
    const next = createInitialGrid(nextDifficulty);
    setDifficulty(nextDifficulty);
    setGrid(next);
    setSnapshot(cloneGrid(next));
    setRemainingMs(ROUND_MS);
    setBoardCompleted(false);
    setWordCelebration(null);
    setIsPlaying(nextDifficulty === "kids");
    setRoundSnapshotLocked(nextDifficulty === "kids");
    setSelected(null);
    setMoves([]);
    setMilestonesEarned(0);
    milestonesRef.current = 0;
    discoveredWordRunsRef.current = nextDifficulty === "kids" && wordSet
      ? new Set(computeGameScore(next, wordSet).runs.map(runKey))
      : new Set();
    setDiscoveredWordRuns([...discoveredWordRunsRef.current]);
    elapsedMsRef.current = 0;
    setElapsedMs(0);
    recordedStatsRef.current = false;
    setRecordedStats(false);
    celebratedRoundRef.current = false;
    setEndCelebrationKey(0);
    setPostedBoardId(null);
    setPublishedBoard(null);
    setBoardMessage(null);
    setNewRecords([]);
    setLeaderboard([]);
    setPostingEligible(true);
    setAttemptId(null);
  }, [wordSet]);

  useEffect(() => {
    const goHome = () => handleDifficultyChange("medium");
    window.addEventListener("word-slide:go-home", goHome);
    return () => window.removeEventListener("word-slide:go-home", goHome);
  }, [handleDifficultyChange]);

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("difficulty");
    if (requested !== "easy" && requested !== "medium" && requested !== "hard") return;
    const timer = window.setTimeout(() => handleDifficultyChange(requested), 0);
    return () => window.clearTimeout(timer);
  }, [handleDifficultyChange]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (new URLSearchParams(window.location.search).get("pace") === "casual") setPace("casual");
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const handleStart = useCallback(async () => {
    if (isPlaying) return;
    if (hasResumableStandardSession
      && !window.confirm("Start a new Standard Word Slide game and replace the saved session on this device?")) return;
    const roundFinished = remainingMs <= 0 || boardCompleted;
    const startingGrid = roundFinished ? snapshot : grid;
    if (roundFinished) {
      setPostingEligible(false);
      setGrid(cloneGrid(snapshot));
      setRemainingMs(ROUND_MS);
      setBoardCompleted(false);
      setWordCelebration(null);
      setSelected(null);
      setRoundSnapshotLocked(true);
      setMoves([]);
      setMilestonesEarned(0);
      milestonesRef.current = 0;
      discoveredWordRunsRef.current = new Set();
      setDiscoveredWordRuns([]);
      elapsedMsRef.current = 0;
      setElapsedMs(0);
      recordedStatsRef.current = false;
      setRecordedStats(false);
      celebratedRoundRef.current = false;
      setEndCelebrationKey(0);
      setPublishedBoard(null);
      setBoardMessage(null);
      setNewRecords([]);
    } else if (!roundSnapshotLocked) {
      setPreparingGame(true);
      const reserved = await reserveGameAttempt(apiBase, postedBoardId ? { difficulty, postedBoardId } : { difficulty, initialBoard: grid });
      setPreparingGame(false);
      setAttemptId(reserved);
      setPostingEligible(Boolean(reserved));
      if (!reserved) setBoardMessage("You can play, but this round cannot be posted because a first-attempt reservation was unavailable.");
      setSnapshot(cloneGrid(grid));
      setRoundSnapshotLocked(true);
    }
    if (wordSet) {
      const startingRuns = new Set(
        computeGameScore(startingGrid, wordSet).runs.map(runKey),
      );
      discoveredWordRunsRef.current = new Set(startingRuns);
      setDiscoveredWordRuns([...startingRuns]);
    }
    setIsPlaying(true);
    setWasStopped(false);
  }, [boardCompleted, difficulty, grid, hasResumableStandardSession, isPlaying, postedBoardId, remainingMs, roundSnapshotLocked, snapshot, wordSet]);

  const handleStop = useCallback(() => {
    void invalidateGameAttempt(apiBase, attemptId);
    setIsPlaying(false);
    setWasStopped(true);
    setSelected(null);
    setPostingEligible(false);
    setAttemptId(null);
    setBoardMessage("Game stopped. Resumed games cannot be posted.");
  }, [attemptId]);

  const handleNewGame = useCallback(async () => {
    const next = createInitialGrid(difficulty);
    setPreparingGame(true);
    const reserved = await reserveGameAttempt(apiBase, {
      difficulty,
      initialBoard: next,
    });
    setPreparingGame(false);
    setGrid(next);
    setSnapshot(cloneGrid(next));
    setRemainingMs(ROUND_MS);
    setBoardCompleted(false);
    setWordCelebration(null);
    setSelected(null);
    setMoves([]);
    setMilestonesEarned(0);
    milestonesRef.current = 0;
    discoveredWordRunsRef.current = wordSet
      ? new Set(computeGameScore(next, wordSet).runs.map(runKey))
      : new Set();
    setDiscoveredWordRuns([...discoveredWordRunsRef.current]);
    elapsedMsRef.current = 0;
    setElapsedMs(0);
    recordedStatsRef.current = false;
    setRecordedStats(false);
    celebratedRoundRef.current = false;
    setEndCelebrationKey(0);
    setPostedBoardId(null);
    setPublishedBoard(null);
    setNewRecords([]);
    setLeaderboard([]);
    setAttemptId(reserved);
    setPostingEligible(Boolean(reserved));
    setRoundSnapshotLocked(true);
    setBoardMessage(reserved ? null : "This game cannot be posted because a first-attempt reservation was unavailable.");
    setIsPlaying(true);
    setWasStopped(false);
  }, [difficulty, wordSet]);

  const handleResumeSavedSession = useCallback(() => {
    if (!savedStandardSession || savedStandardSession.status === "completed") return;
    const resumed = resumeWordSlideStandardSession(savedStandardSession);
    void invalidateGameAttempt(apiBase, savedStandardSession.attemptId);
    setDifficulty(resumed.difficulty);
    setPace(resumed.pace);
    setGrid(cloneGrid(resumed.grid));
    setSnapshot(cloneGrid(resumed.initialGrid));
    setRemainingMs(resumed.remainingMs);
    setBoardCompleted(resumed.boardCompleted);
    setWordCelebration(null);
    setIsPlaying(false);
    setWasStopped(true);
    setRoundSnapshotLocked(true);
    setSelected(null);
    setMoves(resumed.moves.map((move) => ({
      from: { ...move.from },
      to: { ...move.to },
      elapsedMs: move.elapsedMs,
    })));
    setMilestonesEarned(resumed.milestonesEarned);
    milestonesRef.current = resumed.milestonesEarned;
    discoveredWordRunsRef.current = new Set(resumed.discoveredWordRuns);
    setDiscoveredWordRuns([...resumed.discoveredWordRuns]);
    elapsedMsRef.current = resumed.elapsedMs;
    setElapsedMs(resumed.elapsedMs);
    recordedStatsRef.current = resumed.recordedStats;
    setRecordedStats(resumed.recordedStats);
    celebratedRoundRef.current = false;
    setEndCelebrationKey(0);
    setPostedBoardId(resumed.postedBoardId);
    setPublishedBoard(null);
    setNewRecords([]);
    setLeaderboard([]);
    setAttemptId(null);
    setPostingEligible(false);
    setBoardMessage("Saved game restored. Restored games cannot be posted.");
  }, [savedStandardSession]);

  const commitMove = useCallback(
    (next: Cell[][], from: Position, to: Position) => {
      setGrid(next);
      // End each touch interaction cleanly. Keeping the destination selected
      // can leave a stale pointer/focus state in an iPad WKWebView.
      setSelected(null);
      setMoves((current) => [
        ...current,
        { from, to, elapsedMs: elapsedMsRef.current },
      ]);

      if (wordSet) {
        const score = computeGameScore(next, wordSet, remainingMs);
        const nextRuns = new Set(score.runs.map(runKey));
        const newlyDiscovered = [...nextRuns].filter(
          (key) => !discoveredWordRunsRef.current.has(key),
        );
        const formedWord = newlyDiscovered.length > 0;
        if (formedWord) triggerWordHaptic(hapticsEnabled);
        if (difficulty === "kids" && formedWord) {
          setWordCelebration(newlyDiscovered.map((key) => key.split(":", 1)[0]!.toUpperCase()).join(" · "));
        }
        newlyDiscovered.forEach((key) => discoveredWordRunsRef.current.add(key));
        setDiscoveredWordRuns([...discoveredWordRunsRef.current]);
        const milestoneProgress = advanceWordMilestones(
          milestonesRef.current,
          score.wordCount,
        );
        if (milestoneProgress.newlyEarned > 0) {
          milestonesRef.current = milestoneProgress.level;
          setMilestonesEarned(milestoneProgress.level);
          if (pace === "timed") {
            const newlyEarned = milestoneProgress.newlyEarned;
            setRemainingMs((current) => current + newlyEarned * MILESTONE_BONUS_MS);
            setAnimatedBonusSeconds((newlyEarned * MILESTONE_BONUS_MS) / 1000);
            setBonusAnimationKey((current) => current + 1);
          }
        }
        if (soundEnabled && formedWord) playCheerSound(soundVolume);
        else if (soundEnabled) playTileSound(soundVolume);
        const discoveredWords = new Set([...discoveredWordRunsRef.current].map((key) => key.split(":", 1)[0]!));
        const allPossibleWordsFound = pace === "casual" && Boolean(boardPotential?.possibleWords.length) && boardPotential!.possibleWords.every((word) => discoveredWords.has(word));
        if (score.allTilesUsed || allPossibleWordsFound) {
          if (pace === "casual" && elapsedMsRef.current > CASUAL_POST_LIMIT_MS) {
            setPostingEligible(false);
            setBoardMessage("Casual games lasting more than 10 minutes cannot be posted.");
          }
          setBoardCompleted(true);
          setIsPlaying(false);
          setSelected(null);
        }
      } else if (soundEnabled) {
        playTileSound(soundVolume);
      }
    },
    [boardPotential, difficulty, hapticsEnabled, pace, remainingMs, soundEnabled, soundVolume, wordSet],
  );

  const trySlideLetterTo = useCallback(
    (sr: number, sc: number, tr: number, tc: number): boolean => {
      if (!canMove) return false;
      const next = maybeSlideLetterToEmpty(grid, sr, sc, tr, tc);
      if (next) {
        commitMove(next, { r: sr, c: sc }, { r: tr, c: tc });
        return true;
      }
      return false;
    },
    [canMove, commitMove, grid],
  );

  const onCellActivate = useCallback(
    (r: number, c: number) => {
      if (!canMove) return;

      const value = grid[r]![c]!;

      if (value !== null) {
        setSelected({ r, c });
        return;
      }

      if (!selected) return;

      const sr = selected.r;
      const sc = selected.c;
      const src = grid[sr]![sc];
      if (src === null) {
        setSelected(null);
        return;
      }

      if (!trySlideLetterTo(sr, sc, r, c)) setSelected(null);
    },
    [canMove, grid, selected, trySlideLetterTo],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!canMove) return;
      if (!selected) return;
      const { r, c } = selected;

      let dr = 0;
      let dc = 0;
      if (e.key === "ArrowUp") {
        dr = -1;
      } else if (e.key === "ArrowDown") {
        dr = 1;
      } else if (e.key === "ArrowLeft") {
        dc = -1;
      } else if (e.key === "ArrowRight") {
        dc = 1;
      } else return;

      e.preventDefault();

      const letter = grid[r]?.[c];
      if (letter === null || letter === undefined) return;
      const dest = furthestStraightEmpty(grid, r, c, dr, dc);
      if (!dest) return;
      const next = maybeSlideLetterToEmpty(grid, r, c, dest[0], dest[1]);
      if (next) {
        commitMove(next, { r, c }, { r: dest[0], c: dest[1] });
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [canMove, commitMove, grid, selected]);

  const handleReplay = useCallback(() => {
    if (moves.length === 0 || isPlaying) return;
    replayTimersRef.current.forEach(window.clearTimeout);
    replayTimersRef.current = [];
    setGrid(cloneGrid(snapshot));
    setSelected(null);
    setIsReplaying(true);

    let replayGrid = cloneGrid(snapshot);
    moves.forEach((move, index) => {
      const previousElapsed = index === 0 ? 0 : moves[index - 1]!.elapsedMs;
      const delay = Math.max(80, (move.elapsedMs - previousElapsed) / REPLAY_SPEED);
      const priorDelay = moves
        .slice(0, index)
        .reduce(
          (total, item, itemIndex) =>
            total +
            Math.max(
              80,
              (item.elapsedMs -
                (itemIndex === 0 ? 0 : moves[itemIndex - 1]!.elapsedMs)) /
                REPLAY_SPEED,
            ),
          0,
        );
      const timer = window.setTimeout(() => {
        replayGrid =
          maybeSlideLetterToEmpty(
            replayGrid,
            move.from.r,
            move.from.c,
            move.to.r,
            move.to.c,
          ) ?? replayGrid;
        setGrid(cloneGrid(replayGrid));
        setSelected(move.to);
        if (soundEnabled) playTileSound(soundVolume);
        if (index === moves.length - 1) setIsReplaying(false);
      }, priorDelay + delay);
      replayTimersRef.current.push(timer);
    });
  }, [isPlaying, moves, snapshot, soundEnabled, soundVolume]);

  const refreshLeaderboard = useCallback(async (id: string) => {
    if (!apiBase) return;
    const response = await fetch(`${apiBase}/posted-boards/${id}/leaderboard`);
    if (response.ok) setLeaderboard(await response.json());
  }, []);

  const loadPostedBoard = useCallback(async (requestedId: string) => {
    const id = requestedId.trim();
    if (!apiBase || !id) return;
    setBoardMessage("Loading posted board…");
    try {
      const response = await fetch(`${apiBase}/posted-boards/${id}`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const posted = (await response.json()) as {
        id: string;
        initialBoard: Cell[][];
        difficulty: GameDifficulty;
        rulesVersion?: string;
      };
      setPostedBoardId(posted.id);
      setPostingEligible(true);
      setAttemptId(null);
      setDifficulty(posted.difficulty);
      setPace(posted.rulesVersion?.startsWith("casual-") ? "casual" : "timed");
      setGrid(cloneGrid(posted.initialBoard));
      setSnapshot(cloneGrid(posted.initialBoard));
      setRemainingMs(ROUND_MS);
      setBoardCompleted(false);
      setWordCelebration(null);
      setIsPlaying(false);
      setRoundSnapshotLocked(false);
      setMoves([]);
      setMilestonesEarned(0);
      milestonesRef.current = 0;
      discoveredWordRunsRef.current = new Set();
      setDiscoveredWordRuns([]);
      elapsedMsRef.current = 0;
      setElapsedMs(0);
      recordedStatsRef.current = false;
      setRecordedStats(false);
      celebratedRoundRef.current = false;
      setEndCelebrationKey(0);
      setPublishedBoard(null);
      setNewRecords([]);
      setBoardMessage(`Ready to play posted board ${posted.id}`);
      await refreshLeaderboard(posted.id);
    } catch {
      setBoardMessage("Posted board not found.");
    }
  }, [refreshLeaderboard]);

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("board");
    const timer = requested ? window.setTimeout(() => void loadPostedBoard(requested), 0) : null;
    return () => { if (timer !== null) window.clearTimeout(timer); };
  }, [loadPostedBoard]);

  const publishResult = useCallback(async () => {
    if (pace === "casual" && elapsedMsRef.current > CASUAL_POST_LIMIT_MS) {
      setPostingEligible(false);
      setBoardMessage("Casual games lasting more than 10 minutes cannot be posted.");
      return;
    }
    if (!postingEligible) {
      setBoardMessage("Only the first attempt at a board can be posted.");
      return;
    }
    if (!apiBase || !roundScore) {
      setBoardMessage("The posting service is not available.");
      return;
    }
    setPublishing(true);
    setBoardMessage(postedBoardId ? "Posting your score…" : "Validating and posting your board…");
    try {
      const path = postedBoardId
        ? `/posted-boards/${postedBoardId}/runs`
        : "/posted-boards";
      const body = postedBoardId
        ? { attemptId, moves, elapsedMs: pace === "casual" ? Math.max(ROUND_MS, elapsedMsRef.current) : elapsedMsRef.current }
        : {
            attemptId,
            initialBoard: snapshot,
            difficulty,
            moves,
            elapsedMs: pace === "casual" ? Math.max(ROUND_MS, elapsedMsRef.current) : elapsedMsRef.current,
            rulesVersion: pace === "casual" ? "casual-1" : "2",
            dictionaryVersion: GAME_DICTIONARY_VERSION,
          };
      const response = await fetch(`${apiBase}${path}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Development-Player-Key": developmentPlayerKey(),
        },
        body: JSON.stringify(body),
      });
      if (!response.ok) throw new Error(await response.text());
      const posted = (await response.json()) as PostedBoardSummary;
      const id = postedBoardId ?? posted.id;
      setPostedBoardId(id);
      setPublishedBoard({ ...posted, id });
      setPostingEligible(false);
      setBoardMessage(postedBoardId ? "Your verified score is on the leaderboard." : "Your board is posted and ready to share.");
      await refreshLeaderboard(id);
    } catch {
      setBoardMessage("This result could not be posted. Check the server connection and try again.");
    } finally {
      setPublishing(false);
    }
  }, [attemptId, difficulty, moves, pace, postedBoardId, postingEligible, refreshLeaderboard, roundScore, snapshot]);

  const sharePostedBoard = useCallback(async () => {
    if (!postedBoardId) return;
    const url = shareBase ? `${shareBase}/game?board=${encodeURIComponent(postedBoardId)}` : undefined;
    const text = `Can you beat my Word Slide board? Board code: ${postedBoardId}`;
    const shareData = { title: "Word Slide challenge", text, ...(url ? { url } : {}) };
    try {
      if (navigator.share) await navigator.share(shareData);
      else {
        await navigator.clipboard.writeText(url ?? postedBoardId);
        setBoardMessage(url ? "Challenge link copied." : "Board code copied.");
      }
    } catch {
      // Dismissing the native share sheet is not an error the player needs to resolve.
    }
  }, [postedBoardId]);

  useEffect(() => {
    if (
      (remainingMs > 0 && !boardCompleted) ||
      !roundScore ||
      recordedStatsRef.current ||
      !postingEligible ||
      !attemptId
    ) return;
    recordedStatsRef.current = true;
    setRecordedStats(true);
    if (difficulty === "kids") return;
    const records: string[] = [];
    if (roundScore.finalScore > stats.bestScore) records.push("New all-time best score");
    if (roundScore.finalScore > stats.byMode[difficulty].bestScore) records.push(`New ${DIFFICULTIES[difficulty].label.toLowerCase()} best`);
    window.queueMicrotask(() => setNewRecords(records));
    const longestWord = roundScore.runs.reduce(
      (longest, run) => run.word.length > longest.length ? run.word : longest,
      "",
    );
    recordRound(roundScore.finalScore, roundScore.wordCount, milestonesEarned, difficulty, longestWord, roundScore.runs.map((run) => run.length), roundScore.allTilesUsed);
  }, [attemptId, boardCompleted, difficulty, milestonesEarned, postingEligible, recordRound, remainingMs, roundScore, stats.bestScore, stats.byMode]);

  const boardMaximized = isPlaying || endCelebrationKey > 0;
  const boardConfig = DIFFICULTIES[difficulty];

  const boardShellStyle = useMemo(() => {
    const heightBudget = boardMaximized
      ? "calc(100dvh - 6.5rem - env(safe-area-inset-top) - env(safe-area-inset-bottom))"
      : "calc(100dvh - 15rem)";
    return {
      width: `min(calc(100vw - 1rem), calc(${heightBudget} * ${boardConfig.cols} / ${boardConfig.rows}))`,
      aspectRatio: `${boardConfig.cols} / ${boardConfig.rows}`,
      marginInline: "auto",
    } as const;
  }, [boardConfig.cols, boardConfig.rows, boardMaximized]);

  const displayedCells = useMemo(
    () => grid.flatMap((row, r) => row.map((cell, c) => ({ cell, r, c }))),
    [grid],
  );
  const reachableCells = useMemo(() => {
    const cells = new Set<string>();
    if (!selected || !canMove) return cells;
    for (let r = 0; r < grid.length; r++) {
      for (let c = 0; c < grid[r]!.length; c++) {
        if (grid[r]![c] === null && findClearPath(grid, selected.r, selected.c, r, c)) cells.add(posKey(r, c));
      }
    }
    return cells;
  }, [canMove, grid, selected]);

  const gridStyle = {
    display: "grid",
    height: "100%",
    width: "100%",
    gridTemplateColumns: `repeat(${boardConfig.cols}, minmax(0, 1fr))`,
    gridTemplateRows: `repeat(${boardConfig.rows}, minmax(0, 1fr))`,
    gap: "clamp(2px, 0.9vw, 4px)",
  } as const;

  return (
    <div
      className={[
        "outline-none mx-auto w-full rounded-xl ring-1 ring-zinc-800 focus-visible:ring-2 focus-visible:ring-violet-500",
        boardMaximized
          ? "fixed inset-0 z-50 flex flex-col overflow-hidden rounded-none bg-[#0a0a0f] px-2 pb-[var(--tinesty-navigation-offset)] pt-[max(0.5rem,env(safe-area-inset-top))]"
          : "p-3",
        "transition-[padding] duration-300 ease-out",
      ].join(" ")}
      tabIndex={0}
      role="application"
      aria-label="Letter grid game. Slide letters along clear paths through empty cells."
    >
      <InterstitialAdPlaceholder open={showInterstitial} onClose={() => setShowInterstitial(false)} />
      {bonusAnimationKey > 0 && (
        <div
          key={bonusAnimationKey}
          className="bonus-clock-overlay"
          role="status"
          aria-live="assertive"
        >
          <div className="bonus-clock-card">
            <div className="bonus-clock" aria-hidden="true">
              <span className="bonus-clock-mark bonus-clock-mark-12">12</span>
              <span className="bonus-clock-mark bonus-clock-mark-3">3</span>
              <span className="bonus-clock-mark bonus-clock-mark-6">6</span>
              <span className="bonus-clock-mark bonus-clock-mark-9">9</span>
              <span className="bonus-clock-hand bonus-clock-hour-hand" />
              <span className="bonus-clock-hand bonus-clock-minute-hand" />
              <span className="bonus-clock-center" />
              <span className="bonus-clock-rewind">↶</span>
            </div>
            <strong>+{animatedBonusSeconds} seconds</strong>
            <span>Bonus time added</span>
          </div>
        </div>
      )}
      {endCelebrationKey > 0 && (
        <div className="end-good-job" role="status" aria-live="assertive">
          {celebrationPhrase}
        </div>
      )}
      {wordCelebration && <div className="pointer-events-none fixed inset-0 z-[70] grid place-items-center" role="status" aria-live="polite"><div className="rounded-2xl bg-violet-600/95 px-6 py-4 text-center text-2xl font-bold text-white ring-4 ring-violet-300"><span className="block text-xs uppercase tracking-widest text-violet-100">Great word!</span>{wordCelebration}</div></div>}
      {!boardMaximized && <GamePaceToggle pace={pace} onChange={(next) => { if (!isPlaying) setPace(next); }} />}
      {!boardMaximized && (
        <fieldset className="mb-4">
          <legend className="sr-only">Challenge level</legend>
          <div className="grid grid-cols-5 gap-1.5">
            {(Object.entries(DIFFICULTIES) as [GameDifficulty, (typeof DIFFICULTIES)[GameDifficulty]][]).filter(([key]) => key !== "kids").map(([key, config]) => (
              <button key={key} type="button" onClick={() => handleDifficultyChange(key)} aria-pressed={difficulty === key} className={`rounded-lg px-1 py-2 text-sm font-semibold ring-1 transition ${difficulty === key ? "bg-violet-600 text-white ring-violet-400" : "bg-zinc-900 text-zinc-400 ring-zinc-700"}`}>{config.label}</button>
            ))}
            <Link href={`/game/lightning?pace=${pace}`} className="rounded-lg px-1 py-2 text-center text-sm font-semibold text-zinc-400 ring-1 ring-zinc-700 transition">Lightning</Link>
            <Link href="/game/waterfall" className="rounded-lg px-1 py-2 text-center text-sm font-semibold text-zinc-400 ring-1 ring-zinc-700 transition">Waterfall</Link>
          </div>
        </fieldset>
      )}
      {!boardMaximized && <details className="group mb-4 rounded-lg bg-zinc-950/70 ring-1 ring-zinc-800"><summary className="cursor-pointer list-none px-3 py-2 text-center text-sm text-zinc-400">How to play <span className="inline-block transition group-open:rotate-180">⌄</span></summary><div className="border-t border-zinc-800 p-3"> 
      <div
        className={[
          "grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none",
          boardMaximized ? "grid-rows-[0fr]" : "grid-rows-[1fr]",
        ].join(" ")}
      >
        <div className="min-h-0 overflow-hidden">
          <p className="mb-3 text-sm leading-5 text-zinc-500">
            Move letters through open spaces to form complete words across or down.
            Valid words turn <span className="text-emerald-400">green</span>. Every 10 words adds time; using every tile earns completion and remaining-time bonuses.
          </p>
        </div>
      </div>
      {!wordSet && (
        <p className="mb-2 text-center text-xs text-zinc-600">Loading dictionary…</p>
      )}
      {!boardMaximized && difficulty === "kids" && boardPotential && <section className="rounded-xl bg-sky-950/60 p-3 ring-1 ring-sky-800"><h2 className="text-sm font-semibold text-white">Possible words</h2><div className="mt-3 flex max-h-32 flex-wrap gap-2 overflow-y-auto">{boardPotential.possibleWords.map((word) => <span key={word} className="rounded-full bg-sky-900 px-2.5 py-1 text-sm font-medium uppercase text-sky-100">{word}</span>)}</div></section>}
      </div></details>}
      {!boardMaximized && hasResumableStandardSession && (
        <section className="mb-4 rounded-xl bg-cyan-950/35 p-3 ring-1 ring-cyan-700/60">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-cyan-100">Saved Standard game</p>
              <p className="mt-0.5 text-xs text-cyan-200/70">{savedStandardSession.difficulty} · {savedStandardSession.pace} · {savedStandardSession.moves.length} moves</p>
            </div>
            <button type="button" onClick={handleResumeSavedSession} className="rounded-lg bg-cyan-600 px-3 py-2 text-sm font-bold text-white ring-1 ring-cyan-400">
              Resume
            </button>
          </div>
        </section>
      )}
      {!boardMaximized && standardSaveError && (
        <p className="mb-4 rounded-xl bg-rose-950/55 px-3 py-2 text-xs font-semibold text-rose-200 ring-1 ring-rose-800">
          {standardSaveError}
        </p>
      )}
      <div
        className={[
          "shrink-0 items-center justify-center transition-[margin,padding,gap] duration-300 ease-out motion-reduce:transition-none",
          boardMaximized
            ? "mb-1 flex flex-row gap-2"
            : "mb-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap",
        ].join(" ")}
      >
        {(isPlaying || moves.length > 0) && <div
          className={[
            "rounded-lg bg-zinc-900 font-mono tabular-nums text-zinc-100 ring-1 ring-zinc-800 transition-[padding,font-size] duration-300",
            boardMaximized ? "px-3 py-1.5 text-lg" : "px-4 py-2 text-xl",
          ].join(" ")}
          aria-live="polite"
        >
          {pace === "casual" ? "Casual" : formatTime(remainingMs)}
        </div>}
        {(isPlaying || moves.length > 0) && <div className="text-xs text-emerald-400" aria-live="polite">
          {milestonesEarned >= WORD_MILESTONE_THRESHOLDS.length
            ? "All time bonuses earned"
            : `Next bonus at ${WORD_MILESTONE_THRESHOLDS[milestonesEarned]} words`}
        </div>}
        {difficulty !== "kids" && (isPlaying || moves.length > 0) && <div className="rounded-lg bg-zinc-900 px-2.5 py-1.5 text-xs tabular-nums text-zinc-300 ring-1 ring-zinc-800" aria-live="polite">
          <strong className="text-emerald-300">{liveScore?.wordCount ?? 0}</strong> words · <strong className="text-amber-300">{(liveScore?.finalScore ?? 0).toLocaleString()}</strong> pts
        </div>}
        <div
          className={[
            "flex flex-wrap items-center justify-center gap-2",
            boardMaximized ? "" : "w-full",
          ].join(" ")}
        >
          {!boardMaximized && (
          <>
          {moves.length > 0 && <button
            type="button"
            onClick={handleResetBoard}
            className={[
              "rounded-lg bg-zinc-800 font-medium text-zinc-100 ring-1 ring-zinc-700 hover:bg-zinc-700 transition-[padding,font-size] duration-300",
              isPlaying ? "px-2 py-1.5 text-xs" : "px-3 py-2 text-sm",
            ].join(" ")}
          >
            Reset
          </button>}
          <button
            type="button"
            onClick={handleRandomize}
            className={[
              "rounded-lg bg-zinc-800 font-medium text-zinc-100 ring-1 ring-zinc-700 hover:bg-zinc-700 transition-[padding,font-size] duration-300",
              isPlaying ? "px-2 py-1.5 text-xs" : "px-3 py-2 text-sm",
            ].join(" ")}
          >
            Change Board
          </button>
          {moves.length > 0 && <button
            type="button"
            onClick={handleReplay}
            disabled={moves.length === 0 || isPlaying || isReplaying}
            className="rounded-lg bg-sky-900/80 px-3 py-2 text-sm font-medium text-sky-100 ring-1 ring-sky-700/60 disabled:opacity-40"
          >
            {isReplaying ? "Replaying 4×…" : `Replay 4× (${moves.length})`}
          </button>}
          </>
          )}
          {endCelebrationKey > 0 ? (
            <span className="rounded-lg bg-fuchsia-900/80 px-3 py-1.5 text-xs font-semibold text-fuchsia-100 ring-1 ring-fuchsia-500/70">
              Time! Celebrating words…
            </span>
          ) : isPlaying && difficulty === "kids" ? (
            <button
              type="button"
              onClick={() => handleDifficultyChange("medium")}
              className="rounded-lg bg-amber-800 px-3 py-1.5 text-xs font-semibold text-amber-50 ring-1 ring-amber-600"
            >
              Exit Kids
            </button>
          ) : isPlaying ? (
            <button
              type="button"
              onClick={handleStop}
              className="rounded-lg bg-amber-900/80 px-2 py-1.5 text-xs font-medium text-amber-100 ring-1 ring-amber-700/60 transition-[padding,font-size] duration-300 hover:bg-amber-900"
            >
              Stop
            </button>
          ) : wasStopped && remainingMs > 0 && !boardCompleted ? (
            <>
              <button
                type="button"
                onClick={() => void handleStart()}
                disabled={preparingGame}
                className="rounded-lg bg-violet-600 px-3 py-2 text-sm font-medium text-white ring-1 ring-violet-500 disabled:opacity-40"
              >
                Resume
              </button>
              <button
                type="button"
                onClick={() => void handleNewGame()}
                disabled={preparingGame}
                className="rounded-lg bg-zinc-800 px-3 py-2 text-sm font-medium text-white ring-1 ring-zinc-700 disabled:opacity-40"
              >
                {preparingGame ? "Preparing…" : "New Game"}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => void handleStart()}
              disabled={preparingGame}
              className="rounded-lg bg-violet-600 px-3 py-2 text-sm font-medium text-white ring-1 ring-violet-500 hover:bg-violet-500"
            >
              {preparingGame ? "Preparing…" : "Start game"}
            </button>
          )}
        </div>
      </div>
      {!canMove && (moves.length > 0 || remainingMs <= 0 || boardCompleted) && (
        <p className="mb-3 text-center text-sm text-amber-400/90">
          {boardCompleted
            ? "Board complete — every tile is part of a valid word!"
            : remainingMs <= 0
              ? "Time is up — tiles are locked until you start a new round."
            : "Game stopped — resume this unpostable game or start a new one."}
        </p>
      )}
      {difficulty !== "kids" && (remainingMs <= 0 || boardCompleted) && roundScore && endCelebrationKey === 0 && (
        <div
          className="mb-4 max-w-md rounded-xl bg-zinc-900/90 p-4 text-sm ring-1 ring-zinc-700 mx-auto"
          aria-live="polite"
        >
          <h2 className="mb-2 text-center text-base font-semibold text-white">
            Round score
          </h2>
          <p className="mb-3 text-center text-2xl font-semibold tabular-nums text-emerald-400">
            {roundScore.finalScore.toLocaleString()}
          </p>
          {roundScore.allTilesUsed && <div className="mb-3 rounded-lg bg-emerald-950/60 p-3 text-center text-sm text-emerald-200"><strong className="block text-base">Every tile used!</strong><span className="block">Completion bonus: {roundScore.completionBonus.toLocaleString()}</span><span className="block">Time bonus: {roundScore.timeBonus.toLocaleString()}</span></div>}
          <p className="mb-2 text-center text-zinc-500">
            {roundScore.wordCount === 0
              ? "No valid words of length 2+ on the board."
              : `${roundScore.wordCount} word${roundScore.wordCount === 1 ? "" : "s"} found · subtotal ${roundScore.sumWordScores.toLocaleString()} × ${roundScore.wordCount}`}
          </p>
          {roundScore.wordCount > 0 && (
            <ul className="max-h-40 space-y-1 overflow-y-auto border-t border-zinc-800 pt-2 text-zinc-400">
              {roundScore.runs.map((run, i) => {
                const pts = scoreWordLength(run.length);
                return (
                  <li
                    key={`${run.word}-${i}-${run.cells[0]?.[0]}-${run.cells[0]?.[1]}`}
                    className="flex justify-between gap-2 text-xs"
                  >
                    <span className="font-medium text-zinc-300">
                      {run.word.toUpperCase()}{" "}
                      <span className="font-normal text-zinc-500">
                        ({run.length} tiles)
                      </span>
                    </span>
                    <span className="shrink-0 tabular-nums text-zinc-500">
                      {run.length > 4
                        ? `10×${run.length}×${run.length}`
                        : `10×${run.length}`}{" "}
                      = {pts}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
          {newRecords.length > 0 && <ul className="mt-3 space-y-1 rounded-lg bg-amber-950/50 p-3 text-center text-xs font-medium text-amber-200">{newRecords.map((record) => <li key={record}>{record}</li>)}</ul>}
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => void publishResult()} disabled={publishing || !postingEligible} className="rounded-lg bg-emerald-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">{publishing ? "Posting…" : postedBoardId ? "Post score" : "Post this board"}</button>
            <button type="button" onClick={handleReplay} disabled={moves.length === 0 || isReplaying} className="rounded-lg bg-sky-900 px-3 py-2 text-sm font-medium text-sky-100 disabled:opacity-50">{isReplaying ? "Replaying…" : "Replay 4×"}</button>
            <button type="button" onClick={() => void handleStart()} className="rounded-lg bg-violet-600 px-3 py-2 text-sm font-medium text-white">Play again</button>
            {postedBoardId ? <button type="button" onClick={() => void sharePostedBoard()} className="rounded-lg bg-zinc-700 px-3 py-2 text-sm font-medium text-white">Challenge / share</button> : <span />}
          </div>
          {publishedBoard && <p className="mt-3 text-center text-xs text-zinc-400">Posted by {publishedBoard.playerAlias} · code <strong className="text-white">{publishedBoard.id}</strong></p>}
          {!postingEligible && <p className="mt-3 text-center text-xs text-amber-400">Only a reserved first attempt can be posted.</p>}
          {boardMessage && <p className="mt-2 text-center text-xs text-zinc-400">{boardMessage}</p>}
        </div>
      )}
      {(remainingMs <= 0 || boardCompleted) && !roundScore && (
        <p className="mb-3 text-center text-xs text-zinc-600">
          Loading score…
        </p>
      )}
      {leaderboard.length > 0 && endCelebrationKey === 0 && (
        <section className="mb-4 rounded-xl bg-zinc-900/90 p-4 ring-1 ring-zinc-700">
          <h2 className="mb-2 text-center text-base font-semibold text-white">
            Leaderboard
          </h2>
          <ol className="space-y-1 text-sm text-zinc-300">
            {leaderboard.map((entry, index) => (
              <li key={entry.id} className="flex justify-between gap-3">
                <span className="truncate">
                  {index + 1}. {entry.playerAlias}
                </span>
                <span className="shrink-0 tabular-nums text-emerald-400">
                  {entry.score.toLocaleString()} · {entry.wordCount} words
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}
      <div className={`relative ${boardMaximized ? "min-h-0 shrink" : ""}`} style={boardShellStyle}>
        {!boardMaximized && boardPotential && <div className="pointer-events-none absolute left-1/2 top-3 z-20 -translate-x-1/2 whitespace-nowrap rounded-xl bg-zinc-950/90 px-5 py-3 text-sm text-zinc-200 shadow-xl ring-2 ring-violet-500/70 backdrop-blur"><span className="block text-center text-xs font-semibold uppercase tracking-wide text-violet-200">Board potential</span><span className="mt-1 block"><b className="text-base text-emerald-300">{boardPotential.potentialWordCount}</b> words <span className="mx-1 text-zinc-600">·</span> <b className="text-base text-amber-300">{boardPotential.projectedHighScore.toLocaleString()}</b> pts</span></div>}
        <div style={gridStyle} className="theme-game-board">
        {displayedCells.map(({ cell, r, c }) => {
            const isSelected = selected?.r === r && selected?.c === c;
            const hasLetter = cell !== null;
            const inValidWord = hasLetter && validWordKeys.has(`${r},${c}`);
            const celebratingWord = endCelebrationKey > 0 && inValidWord;
            const celebrationIndex = celebrationCellOrder.get(`${r},${c}`);
            const celebrationDistance = celebrationIndex === undefined || celebrationCellOrder.size === 0
              ? Number.POSITIVE_INFINITY
              : (celebrationFrame - celebrationIndex + celebrationCellOrder.size) % celebrationCellOrder.size;
            const inRainbowTrail = celebratingWord && celebrationDistance < Math.min(7, celebrationCellOrder.size);
            const kidsProfile = difficulty === "kids" && hasLetter ? kidsTileProfile(cell) : null;
            const isReachable = reachableCells.has(`${r},${c}`);
            const letterClasses = (() => {
              if (!hasLetter) return "";
              if (isSelected) {
                return inValidWord
                  ? "bg-emerald-600 text-white ring-2 ring-violet-300"
                  : "bg-violet-600 text-white ring-2 ring-violet-300";
              }
              if (inValidWord) {
                return "bg-emerald-600 text-white hover:bg-emerald-500";
              }
              return "bg-zinc-800 text-zinc-100 hover:bg-zinc-700";
            })();
            return (
              <button
                key={`${r}-${c}`}
                type="button"
                disabled={!canMove}
                onClick={() => onCellActivate(r, c)}
                data-selected={hasLetter ? isSelected : undefined}
                className={[
                  "flex h-full min-h-0 min-w-0 w-full items-center justify-center rounded-md text-sm font-semibold transition-colors select-none touch-manipulation",
                  hasLetter && !kidsProfile ? "tinesty-raised-tile tinesty-tile-button" : "",
                  !canMove && !celebratingWord ? "cursor-not-allowed opacity-50" : "",
                  celebratingWord ? "end-rainbow-word-tile" : "",
                  inRainbowTrail ? "end-rainbow-active-tile" : "",
                  hasLetter
                    ? kidsProfile ? "kids-cell-button" : `${letterClasses} ${!inValidWord && !isSelected ? "theme-game-tile" : ""} ${isSelected ? "relative z-10" : ""}`
                    : isReachable
                      ? "cursor-pointer bg-violet-500/30 ring-2 ring-violet-400"
                      : "cursor-default bg-zinc-900/80 ring-1 ring-dashed ring-zinc-700 hover:bg-zinc-900",
                ]
                  .filter(Boolean)
                  .join(" ")}
                aria-label={
                  hasLetter
                    ? `Letter ${cell}${isSelected ? ", selected" : ""}${inValidWord ? ", in valid word" : ""}`
                    : "Empty"
                }
                aria-pressed={hasLetter ? isSelected : undefined}
                style={
                  inRainbowTrail
                    ? ({
                        "--rainbow-hue": `${(6 - celebrationDistance) * 51}`,
                      } as CSSProperties)
                    : undefined
                }
              >
                {hasLetter ? kidsProfile
                  ? <span className={`kids-tile kids-tile-${kidsProfile.color} ${isSelected ? "kids-tile-selected" : ""} ${inValidWord ? "kids-tile-valid" : ""} ${celebratingWord ? "end-rainbow-word-tile" : ""} ${inRainbowTrail ? "end-rainbow-active-tile" : ""}`} style={inRainbowTrail ? ({ "--rainbow-hue": `${(6 - celebrationDistance) * 51}` } as CSSProperties) : undefined}><span className={`kids-shape kids-shape-${kidsProfile.shape}`}><span className="kids-letter">{cell}</span></span></span>
                  : cell
                  : ""}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
