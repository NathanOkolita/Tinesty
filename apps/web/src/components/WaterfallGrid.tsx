"use client";

import Link from "next/link";
import { CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAppState } from "@/components/AppState";
import { GAME_DICTIONARY_VERSION, loadGameWordSet } from "@/lib/gameDictionary";
import { invalidateGameAttempt, reserveGameAttempt } from "@/lib/gameAttempts";
import { recordCompletedGameForInterstitial } from "@/lib/interstitialAds";
import { InterstitialAdPlaceholder } from "@/components/InterstitialAdPlaceholder";
import { GamePaceToggle } from "@/components/GamePaceToggle";
import { useLocalGameSession } from "@/components/useLocalGameSession";
import { findValidWordRuns, scoreWordLength } from "@/lib/wordHighlight";
import { triggerWordHaptic } from "@/lib/haptics";
import { LOCAL_STORAGE_KEYS } from "@/lib/storageCompatibility";
import {
  resumeWordSlideWaterfallSession,
  validateWordSlideWaterfallSession,
  WORD_SLIDE_WATERFALL_RULES_VERSION,
  WORD_SLIDE_WATERFALL_SAVE_KEY,
  wordSlideWaterfallSaveStatus,
  type WordSlideWaterfallSession,
} from "@/lib/wordSlideWaterfallSession";

const ROWS = 11,
  COLS = 7,
  BASE_MS = 120_000,
  DROP_MS = 10_000,
  BONUS_MS = 20_000;
const LETTER_POOL =
  "EEEEEEEEEEEEAAAAAAAAAIIIIIIIIOOOOOOOONNNNNNRRRRRRTTTTTTLLLLSSSSUUUUDDDDGGGBBCCMMPPFFHHVVWWYYKJXQZ";
type Cell = string | null;
type Position = { r: number; c: number };
type Move = { from: Position; to: Position; elapsedMs: number };
type Batch = { letters: string; columns: number[] };
type FoundWord = { word: string; points: number };
type Challenge = {
  id: string;
  difficulty: "waterfall";
  waterfallSchedule: Batch[];
};
const END_PHRASES = ["Good job", "Great", "You did it", "Nice", "Spectacular", "Amazing", "Incredible", "Woohoo", "Congratulations", "Outstanding"];

const emptyBoard = () =>
  Array.from({ length: ROWS }, () => Array<Cell>(COLS).fill(null));
const clone = (board: Cell[][]) => board.map((row) => [...row]);
const shuffled = <T,>(source: T[]) => {
  const values = [...source];
  for (let i = values.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [values[i], values[j]] = [values[j]!, values[i]!];
  }
  return values;
};
function generateSchedule(): Batch[] {
  const letters = Array.from(
    { length: 72 },
    () => LETTER_POOL[Math.floor(Math.random() * LETTER_POOL.length)]!,
  );
  return Array.from({ length: 24 }, (_, index) => ({
    letters: letters.slice(index * 3, index * 3 + 3).join(""),
    columns: shuffled([0, 1, 2, 3, 4, 5, 6]).slice(0, 3),
  }));
}
function drop(board: Cell[][], batch?: Batch): Cell[][] {
  const next = emptyBoard();
  for (let row = 1; row < ROWS; row++) next[row] = [...board[row - 1]!];
  batch?.columns.forEach((column, index) => {
    next[0]![column] = batch.letters[index]!;
  });
  return next;
}
function canReach(board: Cell[][], from: Position, to: Position): boolean {
  if (!board[from.r]?.[from.c] || board[to.r]?.[to.c] !== null) return false;
  const queue = [from],
    seen = new Set([`${from.r},${from.c}`]);
  for (let head = 0; head < queue.length; head++) {
    const current = queue[head]!;
    if (current.r === to.r && current.c === to.c) return true;
    for (const [dr, dc] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ]) {
      const next = { r: current.r + dr!, c: current.c + dc! },
        key = `${next.r},${next.c}`;
      if (
        next.r < 0 ||
        next.r >= ROWS ||
        next.c < 0 ||
        next.c >= COLS ||
        seen.has(key)
      )
        continue;
      if (
        !(next.r === to.r && next.c === to.c) &&
        board[next.r]![next.c] !== null
      )
        continue;
      seen.add(key);
      queue.push(next);
    }
  }
  return false;
}
function playerKey(): string {
  let key = localStorage.getItem(LOCAL_STORAGE_KEYS.developmentPlayerKey);
  if (!key) {
    key = crypto.randomUUID();
    localStorage.setItem(LOCAL_STORAGE_KEYS.developmentPlayerKey, key);
  }
  return key;
}
const formatTime = (ms: number) => {
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};

export function WaterfallGrid() {
  const { hapticsEnabled, recordRound, setGameplayActive, setMusicTimeRemaining } =
    useAppState();
  const [words, setWords] = useState<Set<string> | null>(null);
  const [board, setBoard] = useState<Cell[][]>(emptyBoard);
  const boardRef = useRef(board);
  const [schedule, setSchedule] = useState<Batch[]>([]);
  const [moves, setMoves] = useState<Move[]>([]);
  const [foundWords, setFoundWords] = useState<FoundWord[]>([]);
  const foundRef = useRef(new Set<string>());
  const [selected, setSelected] = useState<Position | null>(null);
  const [remaining, setRemaining] = useState(BASE_MS);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [nextDrop, setNextDrop] = useState(0);
  const [milestonesEarned, setMilestonesEarned] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [wasStopped, setWasStopped] = useState(false);
  const [finished, setFinished] = useState(false);
  const [showInterstitial, setShowInterstitial] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const [celebrationFrame, setCelebrationFrame] = useState(0);
  const [celebrationPhrase, setCelebrationPhrase] = useState("Good job");
  const [boardId, setBoardId] = useState<string | null>(null);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [postingEligible, setPostingEligible] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [message, setMessage] = useState("Loading dictionary…");
  const [recordedStats, setRecordedStats] = useState(false);
  const elapsedRef = useRef(0),
    nextDropRef = useRef(0),
    milestoneRef = useRef(0),
    recordedRef = useRef(false);
  const apiBase = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");
  const score = useMemo(
    () => foundWords.reduce((sum, item) => sum + item.points, 0),
    [foundWords],
  );
  const waterfallSession = useMemo<WordSlideWaterfallSession | null>(() => {
    const started = playing || wasStopped || moves.length > 0 || elapsedMs > 0;
    if (!started || schedule.length !== 24 || nextDrop < 1) return null;
    return {
      rulesVersion: WORD_SLIDE_WATERFALL_RULES_VERSION,
      schedule: schedule.map((batch) => ({ letters: batch.letters, columns: [...batch.columns] })),
      board: clone(board),
      moves: moves.map((move) => ({ ...move, from: { ...move.from }, to: { ...move.to } })),
      foundWords: foundWords.map((word) => ({ ...word })),
      remainingMs: remaining,
      elapsedMs,
      nextDrop,
      milestonesEarned,
      status: finished ? "completed" : playing ? "playing" : "stopped",
      recordedStats,
      postingEligible,
      attemptId,
      boardId,
    };
  }, [attemptId, board, boardId, elapsedMs, finished, foundWords, milestonesEarned, moves, nextDrop, playing, postingEligible, recordedStats, remaining, schedule, wasStopped]);
  const {
    savedGame: savedWaterfallSession,
    ready: waterfallSaveReady,
    error: waterfallSaveError,
  } = useLocalGameSession({
    gameId: "word-slide",
    saveKey: WORD_SLIDE_WATERFALL_SAVE_KEY,
    rulesVersion: WORD_SLIDE_WATERFALL_RULES_VERSION,
    game: waterfallSession,
    validate: validateWordSlideWaterfallSession,
    status: wordSlideWaterfallSaveStatus,
    progressLabel: waterfallSession ? `${foundWords.length} unique ${foundWords.length === 1 ? "word" : "words"}` : undefined,
  });
  const hasResumableWaterfallSession = waterfallSaveReady
    && savedWaterfallSession !== null
    && savedWaterfallSession.status !== "completed"
    && waterfallSession === null;

  useEffect(() => {
    let cancelled = false;
    void loadGameWordSet().then((gameWords) => {
      if (!cancelled) {
        setWords(gameWords);
        setMessage("Waterfall is ready.");
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(() => {
    boardRef.current = board;
  }, [board]);
  useEffect(() => {
    setGameplayActive(playing);
    return () => setGameplayActive(false);
  }, [playing, setGameplayActive]);
  useEffect(() => {
    if (finished && !recordedRef.current && postingEligible && attemptId) {
      recordedRef.current = true;
      setRecordedStats(true);
      const longestWord = foundWords.reduce(
        (longest, item) => item.word.length > longest.length ? item.word : longest,
        "",
      );
      recordRound(score, foundWords.length, milestoneRef.current, "waterfall", longestWord, foundWords.map((item) => item.word.length), false);
    }
  }, [attemptId, finished, foundWords, postingEligible, recordRound, score]);
  useEffect(() => {
    if (!celebrating) return;
    const animation = window.setInterval(() => setCelebrationFrame((value) => value + 1), 120);
    const finish = window.setTimeout(() => {
      setCelebrating(false);
      setShowInterstitial(recordCompletedGameForInterstitial());
    }, 10_000);
    return () => {
      window.clearInterval(animation);
      window.clearTimeout(finish);
    };
  }, [celebrating]);

  const collectWords = useCallback(
    (current: Cell[][]) => {
      if (!words) return;
      const additions: FoundWord[] = [];
      for (const run of findValidWordRuns(current, words)) {
        const key = run.word.toLowerCase();
        if (!foundRef.current.has(key)) {
          foundRef.current.add(key);
          additions.push({ word: key, points: scoreWordLength(run.length) });
        }
      }
      if (!additions.length) return;
      triggerWordHaptic(hapticsEnabled);
      setFoundWords((currentWords) => [...currentWords, ...additions]);
      const reached = Math.floor(foundRef.current.size / 10);
      if (reached > milestoneRef.current) {
        const earned = reached - milestoneRef.current;
        milestoneRef.current = reached;
        setMilestonesEarned(reached);
        setRemaining((value) => value + earned * BONUS_MS);
        setMessage(
          `+${earned * 20} seconds for ${foundRef.current.size} unique words!`,
        );
      }
    },
    [hapticsEnabled, words],
  );

  useEffect(() => {
    if (!playing || !schedule.length) return;
    const timer = window.setInterval(() => {
      elapsedRef.current += 100;
      setElapsedMs(elapsedRef.current);
      let next = boardRef.current;
      while (
        nextDropRef.current * DROP_MS <= elapsedRef.current
      ) {
        next = drop(next, schedule[nextDropRef.current]);
        nextDropRef.current++;
        setNextDrop(nextDropRef.current);
      }
      if (next !== boardRef.current) {
        boardRef.current = next;
        setBoard(next);
        setSelected(null);
        collectWords(next);
      }
      setRemaining((value) => {
        const updated = Math.max(0, value - 100);
        setMusicTimeRemaining(
          updated,
          BASE_MS + milestoneRef.current * BONUS_MS,
        );
        if (!updated) {
          window.queueMicrotask(() => {
            setPlaying(false);
            setFinished(true);
            setCelebrationPhrase(END_PHRASES[Math.floor(Math.random() * END_PHRASES.length)]!);
            setCelebrationFrame(0);
            setCelebrating(true);
            setMessage("Time is up!");
          });
        }
        return updated;
      });
    }, 100);
    return () => window.clearInterval(timer);
  }, [collectWords, playing, schedule, setMusicTimeRemaining]);

  const loadChallenge = useCallback(
    async (id: string) => {
      if (!apiBase) return;
      const response = await fetch(`${apiBase}/posted-boards/${id}`);
      if (!response.ok) {
        setMessage("Challenge not found.");
        return;
      }
      const challenge = (await response.json()) as Challenge;
      if (
        challenge.difficulty !== "waterfall" ||
        challenge.waterfallSchedule.length !== 24
      ) {
        setMessage("This is not a Waterfall challenge.");
        return;
      }
      setSchedule(challenge.waterfallSchedule);
      setBoardId(challenge.id);
      setMessage("Challenge ready.");
    },
    [apiBase],
  );
  useEffect(() => {
    const id = new URLSearchParams(location.search).get("board");
    const timer = id ? window.setTimeout(() => void loadChallenge(id), 0) : null;
    return () => { if (timer !== null) window.clearTimeout(timer); };
  }, [loadChallenge]);

  const startGame = async (forceNew = false) => {
    if (!words || preparing) return;
    if (!forceNew && hasResumableWaterfallSession
      && !window.confirm("Start a new Waterfall game and replace the saved session on this device?")) return;
    const replayBoardId = forceNew ? null : boardId;
    const nextSchedule =
      replayBoardId && schedule.length === 24 ? schedule : generateSchedule();
    setPreparing(true);
    const reserved = await reserveGameAttempt(
      apiBase,
      replayBoardId
        ? { difficulty: "waterfall", postedBoardId: replayBoardId }
        : { difficulty: "waterfall", waterfallSchedule: nextSchedule },
    );
    setPreparing(false);
    if (forceNew) setBoardId(null);
    setSchedule(nextSchedule);
    setAttemptId(reserved);
    setPostingEligible(Boolean(reserved));
    const initial = drop(emptyBoard(), nextSchedule[0]!);
    boardRef.current = initial;
    setBoard(initial);
    nextDropRef.current = 1;
    setNextDrop(1);
    foundRef.current = new Set();
    setFoundWords([]);
    setMoves([]);
    setSelected(null);
    setRemaining(BASE_MS);
    elapsedRef.current = 0;
    setElapsedMs(0);
    milestoneRef.current = 0;
    setMilestonesEarned(0);
    recordedRef.current = false;
    setRecordedStats(false);
    setFinished(false);
    setCelebrating(false);
    setPlaying(true);
    setWasStopped(false);
    collectWords(initial);
    setMessage(
      reserved
        ? "New letters fall every 10 seconds."
        : "You can play, but this attempt cannot be posted.",
    );
  };
  const stopGame = () => {
    void invalidateGameAttempt(apiBase, attemptId);
    setPlaying(false);
    setWasStopped(true);
    setSelected(null);
    setPostingEligible(false);
    setAttemptId(null);
    setMessage("Game stopped. Resumed games cannot be posted. Resume or start a new game.");
  };
  const resumeSavedGame = () => {
    if (!savedWaterfallSession || savedWaterfallSession.status === "completed") return;
    const resumed = resumeWordSlideWaterfallSession(savedWaterfallSession);
    void invalidateGameAttempt(apiBase, savedWaterfallSession.attemptId);
    setSchedule(resumed.schedule.map((batch) => ({ letters: batch.letters, columns: [...batch.columns] })));
    boardRef.current = clone(resumed.board);
    setBoard(clone(resumed.board));
    setMoves(resumed.moves.map((move) => ({ ...move, from: { ...move.from }, to: { ...move.to } })));
    setFoundWords(resumed.foundWords.map((word) => ({ ...word })));
    foundRef.current = new Set(resumed.foundWords.map(({ word }) => word));
    setSelected(null);
    setRemaining(resumed.remainingMs);
    elapsedRef.current = resumed.elapsedMs;
    setElapsedMs(resumed.elapsedMs);
    nextDropRef.current = resumed.nextDrop;
    setNextDrop(resumed.nextDrop);
    milestoneRef.current = resumed.milestonesEarned;
    setMilestonesEarned(resumed.milestonesEarned);
    setPlaying(false);
    setWasStopped(true);
    setFinished(false);
    setCelebrating(false);
    setBoardId(resumed.boardId);
    setAttemptId(null);
    setPostingEligible(false);
    recordedRef.current = resumed.recordedStats;
    setRecordedStats(resumed.recordedStats);
    setMessage("Saved game restored. Restored games cannot be posted.");
  };
  const moveTile = (row: number, col: number) => {
    if (!playing) return;
    if (board[row]![col]) {
      setSelected({ r: row, c: col });
      return;
    }
    if (!selected || !canReach(board, selected, { r: row, c: col })) return;
    const next = clone(board);
    next[row]![col] = next[selected.r]![selected.c];
    next[selected.r]![selected.c] = null;
    const move = {
      from: selected,
      to: { r: row, c: col },
      elapsedMs: elapsedRef.current,
    };
    boardRef.current = next;
    setBoard(next);
    setMoves((current) => [...current, move]);
    setSelected(null);
    collectWords(next);
  };
  const publish = async () => {
    if (!apiBase || !finished || !postingEligible) {
      setMessage("Only a reserved first attempt can be posted.");
      return;
    }
    const path = boardId ? `/posted-boards/${boardId}/runs` : "/posted-boards";
    const body = boardId
      ? { attemptId, waterfallMoves: moves, elapsedMs: elapsedRef.current }
      : {
          attemptId,
          difficulty: "waterfall",
          waterfallSchedule: schedule,
          waterfallMoves: moves,
          elapsedMs: elapsedRef.current,
          rulesVersion: "waterfall-1",
          dictionaryVersion: GAME_DICTIONARY_VERSION,
        };
    const response = await fetch(`${apiBase}${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-development-player-key": playerKey(),
      },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      setMessage("This result could not be posted.");
      return;
    }
    const result = (await response.json()) as { id: string };
    setBoardId(boardId ?? result.id);
    setPostingEligible(false);
    setMessage("Waterfall challenge posted and ready to share.");
  };

  const tiles = board.flatMap((row, r) =>
    row.map((cell, c) => ({ cell, r, c })),
  );
  const validWordCells = useMemo(() => {
    const cells = new Set<string>();
    if (!words) return cells;
    for (const run of findValidWordRuns(board, words)) {
      for (const [row, col] of run.cells) cells.add(`${row},${col}`);
    }
    return cells;
  }, [board, words]);
  const reachableCells = useMemo(() => {
    const cells = new Set<string>();
    if (!selected || !playing) return cells;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (board[r]![c] === null && canReach(board, selected, { r, c })) cells.add(`${r},${c}`);
      }
    }
    return cells;
  }, [board, playing, selected]);
  const celebrationCellOrder = useMemo(() => {
    const keys = [...validWordCells].sort((left, right) => {
      const [leftRow, leftCol] = left.split(",").map(Number);
      const [rightRow, rightCol] = right.split(",").map(Number);
      return leftRow - rightRow || leftCol - rightCol;
    });
    return new Map(keys.map((key, index) => [key, index]));
  }, [validWordCells]);
  const hasStarted = remaining !== BASE_MS || moves.length > 0;
  const maximized = playing || celebrating;
  const boardStyle = {
    width: maximized
      ? "min(calc(100vw - 1rem), calc((100dvh - 11rem) * 7 / 11))"
      : "min(calc(100vw - 1rem), 27rem)",
    aspectRatio: "7 / 11",
    marginInline: "auto",
  } as const;
  const modes = (
    <div className="mb-4 grid grid-cols-6 gap-1.5 text-xs">
      <Link
        href="/game?difficulty=easy"
        className="rounded-lg py-2 text-center text-zinc-400 ring-1 ring-zinc-700"
      >
        Easy
      </Link>
      <Link
        href="/game?difficulty=medium"
        className="rounded-lg py-2 text-center text-zinc-400 ring-1 ring-zinc-700"
      >
        Medium
      </Link>
      <Link
        href="/game?difficulty=hard"
        className="rounded-lg py-2 text-center text-zinc-400 ring-1 ring-zinc-700"
      >
        Hard
      </Link>
      <Link
        href="/game/lightning"
        className="rounded-lg py-2 text-center text-zinc-400 ring-1 ring-zinc-700"
      >
        Lightning
      </Link>
      <span className="rounded-lg bg-violet-600 py-2 text-center font-semibold text-white">
        Waterfall
      </span>
    </div>
  );
  return (
    <div
      className={`mx-auto w-full rounded-xl ring-1 ring-zinc-800 ${maximized ? "fixed inset-0 z-50 flex flex-col overflow-hidden rounded-none bg-[#0a0a0f] px-2 pb-[var(--tinesty-navigation-offset)] pt-[max(.5rem,env(safe-area-inset-top))]" : "p-3"}`}
    >
      <InterstitialAdPlaceholder open={showInterstitial} onClose={() => setShowInterstitial(false)} />
      {!maximized && <GamePaceToggle pace="timed" onChange={() => {}} timedOnly />}
      {!maximized && modes}
      {!maximized && !finished && (
        <details className="group mb-4 rounded-lg bg-zinc-950/70 ring-1 ring-zinc-800">
          <summary className="cursor-pointer list-none px-3 py-2 text-center text-sm text-zinc-400">
            How to play <span className="inline-block transition group-open:rotate-180">⌄</span>
          </summary>
          <p className="border-t border-zinc-800 p-3 text-sm leading-5 text-zinc-500">
            Three new letters enter the top row every 10 seconds while the board shifts down. Slide letters through open spaces to form words across or down. Each unique word scores once and remains counted after it falls away; every 10 unique words adds 20 seconds. The fixed supply contains 72 letters.
          </p>
        </details>
      )}
      {!maximized && !finished && hasResumableWaterfallSession && savedWaterfallSession && (
        <section className="mb-4 rounded-xl bg-cyan-950/35 p-3 ring-1 ring-cyan-700/60">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-cyan-100">Saved Waterfall game</p>
              <p className="mt-0.5 text-xs text-cyan-200/70">{savedWaterfallSession.foundWords.length} words · {savedWaterfallSession.moves.length} moves</p>
            </div>
            <button type="button" onClick={resumeSavedGame} className="rounded-lg bg-cyan-600 px-3 py-2 text-sm font-bold text-white ring-1 ring-cyan-400">Resume</button>
          </div>
        </section>
      )}
      {!maximized && waterfallSaveError && (
        <p className="mb-4 rounded-xl bg-rose-950/55 px-3 py-2 text-xs font-semibold text-rose-200 ring-1 ring-rose-800">{waterfallSaveError}</p>
      )}
      {celebrating && (
        <div className="pointer-events-none fixed inset-0 z-[70] flex items-center justify-center">
          <div className="rounded-2xl bg-zinc-950/90 px-8 py-5 text-3xl font-black text-white shadow-2xl ring-2 ring-violet-400">
            {celebrationPhrase}!
          </div>
        </div>
      )}
      <div className="mb-2 flex items-center justify-center gap-2">
        <strong className="rounded-lg bg-zinc-900 px-3 py-1.5 font-mono text-white ring-1 ring-zinc-800">
          {formatTime(remaining)}
        </strong>
        <span className="rounded-lg bg-zinc-900 px-2 py-1.5 text-xs text-emerald-400 ring-1 ring-zinc-800">
          {foundWords.length} words · {score.toLocaleString()} pts
        </span>
        {playing ? (
          <button
            onClick={stopGame}
            className="rounded-lg bg-amber-900 px-3 py-1.5 text-xs text-white"
          >
            Stop
          </button>
        ) : !finished && (hasStarted || wasStopped) ? (
          <>
            <button
              onClick={() => {
                setPostingEligible(false);
                setAttemptId(null);
                setPlaying(true);
                setWasStopped(false);
                setMessage("Game resumed. This game cannot be posted.");
              }}
              className="rounded-lg bg-violet-600 px-3 py-1.5 text-xs text-white"
            >
              Resume
            </button>
            <button
              onClick={() => void startGame(true)}
              disabled={preparing}
              className="rounded-lg bg-zinc-800 px-3 py-1.5 text-xs text-white"
            >
              {preparing ? "Preparing…" : "New Game"}
            </button>
          </>
        ) : !finished ? (
          <button
            onClick={() => void startGame(false)}
            disabled={!words || preparing}
            className="rounded-lg bg-violet-600 px-3 py-2 text-sm text-white disabled:opacity-40"
          >
            {preparing ? "Preparing…" : "Start game"}
          </button>
        ) : null}
      </div>
      <p className="mb-2 text-center text-xs text-zinc-500">{message}</p>
      {finished && !celebrating && (
        <section className="mx-auto mb-4 w-full max-w-md rounded-xl bg-zinc-900 p-4 text-center ring-1 ring-zinc-700">
          <h2 className="font-semibold text-white">Waterfall score</h2>
          <p className="my-2 text-3xl font-bold text-emerald-400">{score.toLocaleString()}</p>
          <p className="text-sm text-zinc-400">{foundWords.length} unique words</p>
          <ul className="mt-3 max-h-40 space-y-1 overflow-y-auto border-t border-zinc-800 pt-2 text-left text-xs">
            {foundWords.map((item) => (
              <li key={item.word} className="flex justify-between text-zinc-300">
                <span>{item.word.toUpperCase()}</span>
                <span className="text-emerald-400">{item.points}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button onClick={() => void publish()} disabled={!postingEligible} className="rounded-lg bg-emerald-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-40">
              {boardId ? "Post score" : "Post challenge"}
            </button>
            <button onClick={() => void startGame(true)} className="rounded-lg bg-violet-600 px-3 py-2 text-sm font-semibold text-white">New game</button>
          </div>
        </section>
      )}
      <div style={boardStyle} className="min-h-0 shrink">
        <div className="theme-game-board grid h-full grid-cols-7 grid-rows-11 gap-[clamp(2px,.9vw,4px)]">
          {tiles.map(({ cell, r, c }) => {
            const key = `${r},${c}`;
            const index = celebrationCellOrder.get(key);
            const distance = index === undefined || celebrationCellOrder.size === 0
              ? -1
              : (celebrationFrame - index + celebrationCellOrder.size) % celebrationCellOrder.size;
            const rainbow = celebrating && validWordCells.has(key) && distance >= 0 && distance < Math.min(7, celebrationCellOrder.size);
            const reachable = reachableCells.has(key);
            return (
            <button
              key={key}
              disabled={!playing}
              onClick={() => moveTile(r, c)}
              aria-label={cell ? `Letter ${cell}` : "Empty"}
              aria-pressed={cell ? selected?.r === r && selected.c === c : undefined}
              data-selected={cell ? selected?.r === r && selected.c === c : undefined}
              className={`flex min-h-0 min-w-0 items-center justify-center rounded-md text-sm font-semibold transition-all ${cell ? `tinesty-raised-tile tinesty-tile-button ${validWordCells.has(key) ? "bg-emerald-600 text-white" : `bg-zinc-800 text-white ${selected?.r === r && selected.c === c ? "" : "theme-game-tile"}`}` : reachable ? "bg-violet-500/30 ring-2 ring-violet-400" : "bg-zinc-900/80 ring-1 ring-dashed ring-zinc-700"} ${selected?.r === r && selected.c === c ? "relative z-10 bg-violet-600 ring-2 ring-violet-300" : ""} ${celebrating && validWordCells.has(key) ? "end-rainbow-word-tile" : ""} ${rainbow ? "end-rainbow-active-tile" : ""}`}
              style={rainbow ? ({ "--rainbow-hue": `${(6 - distance) * 51}` } as CSSProperties) : undefined}
            >
              {cell}
            </button>
          );})}
        </div>
      </div>
    </div>
  );
}
