"use client";

import Link from "next/link";
import { useAppState } from "@/components/AppState";
import { GAME_DICTIONARY_VERSION, loadGameWordSet } from "@/lib/gameDictionary";
import { findValidWordRuns, scoreWordLength } from "@/lib/wordHighlight";
import { invalidateGameAttempt, reserveGameAttempt } from "@/lib/gameAttempts";
import { recordCompletedGameForInterstitial } from "@/lib/interstitialAds";
import {
  hideAnswerInDefinition,
  loadWordDefinitions,
} from "@/lib/wordDefinitions";
import { InterstitialAdPlaceholder } from "@/components/InterstitialAdPlaceholder";
import { GamePaceToggle, type GamePace } from "@/components/GamePaceToggle";
import { useLocalGameSession } from "@/components/useLocalGameSession";
import { triggerWordHaptic } from "@/lib/haptics";
import { LOCAL_STORAGE_KEYS } from "@/lib/storageCompatibility";
import {
  resumeWordSlideLightningSession,
  validateWordSlideLightningSession,
  WORD_SLIDE_LIGHTNING_RULES_VERSION,
  WORD_SLIDE_LIGHTNING_SAVE_KEY,
  wordSlideLightningSaveStatus,
  type WordSlideLightningSession,
} from "@/lib/wordSlideLightningSession";
import {
  type CSSProperties,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

const ROWS = 11,
  COLS = 7,
  ROUND_MS = 120_000,
  PAUSE_MS = 1_500;
const CASUAL_POST_LIMIT_MS = 10 * 60 * 1000;
type Cell = string | null;
type Position = { r: number; c: number };
type Stage = { word: string; initialBoard: Cell[][] };
type LightningMove = {
  stage: number;
  from: Position;
  to: Position;
  elapsedMs: number;
};
type CompletedWord = {
  word: string;
  length: number;
  wordPoints: number;
  stageBonus: number;
};
type Challenge = {
  id: string;
  difficulty: "lightning";
  lightningStages: Stage[];
  rulesVersion?: string;
};
const phrases = [
  "Good job",
  "Great",
  "You did it",
  "Nice",
  "Spectacular",
  "Amazing",
  "Incredible",
  "Woohoo",
  "Congratulations",
  "Outstanding",
];

function shuffle<T>(source: T[]): T[] {
  const values = [...source];
  for (let i = values.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [values[i], values[j]] = [values[j]!, values[i]!];
  }
  return values;
}
const emptyBoard = () =>
  Array.from({ length: ROWS }, () => Array<Cell>(COLS).fill(null));
const clone = (board: Cell[][]) => board.map((row) => [...row]);
function createStage(word: string): Stage {
  const flat: Cell[] = Array(ROWS * COLS).fill(null);
  const positions = shuffle(flat.map((_, index) => index));
  shuffle(word.toUpperCase().split("")).forEach((letter, index) => {
    flat[positions[index]!] = letter;
  });
  return {
    word,
    initialBoard: Array.from({ length: ROWS }, (_, row) =>
      flat.slice(row * COLS, (row + 1) * COLS),
    ),
  };
}
function generateStages(words: Set<string>, definitions: Record<string, string>): Stage[] {
  return Array.from({ length: 10 }, (_, index) => {
    const length = index + 2;
    const choices = [...words].filter((word) => word.length === length && definitions[word]);
    return createStage(choices[Math.floor(Math.random() * choices.length)]!);
  });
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
const solvedWord = (board: Cell[][], length: number, words: Set<string>) =>
  findValidWordRuns(board, words).find((run) => run.length === length)?.word;
function revealWord(word: string): Cell[][] {
  const board = emptyBoard(),
    row = Math.floor(ROWS / 2),
    start = Math.floor((COLS - Math.min(COLS, word.length)) / 2);
  word
    .toUpperCase()
    .split("")
    .forEach((letter, index) => {
      const revealRow =
        word.length <= COLS
          ? row
          : Math.floor((ROWS - word.length) / 2) + index;
      const revealCol =
        word.length <= COLS ? start + index : Math.floor(COLS / 2);
      board[revealRow]![revealCol] = letter;
    });
  return board;
}
const formatTime = (ms: number) => {
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};
function playerKey(): string {
  let key = localStorage.getItem(LOCAL_STORAGE_KEYS.developmentPlayerKey);
  if (!key) {
    key = crypto.randomUUID();
    localStorage.setItem(LOCAL_STORAGE_KEYS.developmentPlayerKey, key);
  }
  return key;
}

export function LightningGrid() {
  const { hapticsEnabled, recordRound, setGameplayActive, setMusicTimeRemaining } =
    useAppState();
  const [words, setWords] = useState<Set<string> | null>(null);
  const [pace, setPace] = useState<GamePace>("timed");
  const [definitions, setDefinitions] = useState<Record<string, string>>({});
  const [definitionWord, setDefinitionWord] = useState<string | null>(null);
  const [stages, setStages] = useState<Stage[]>([]);
  const [stage, setStage] = useState(0);
  const [completed, setCompleted] = useState(0);
  const [board, setBoard] = useState<Cell[][]>(emptyBoard);
  const [selected, setSelected] = useState<Position | null>(null);
  const [moves, setMoves] = useState<LightningMove[]>([]);
  const [remaining, setRemaining] = useState(ROUND_MS);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [score, setScore] = useState(0);
  const [completedWords, setCompletedWords] = useState<CompletedWord[]>([]);
  const [postingEligible, setPostingEligible] = useState(true);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [preparingGame, setPreparingGame] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [wasStopped, setWasStopped] = useState(false);
  const [popup, setPopup] = useState<string | null>(null);
  const [celebrating, setCelebrating] = useState(false);
  const [celebrationFrame, setCelebrationFrame] = useState(0);
  const [showScore, setShowScore] = useState(false);
  const [showInterstitial, setShowInterstitial] = useState(false);
  const [phrase, setPhrase] = useState("Good job");
  const [boardId, setBoardId] = useState<string | null>(null);
  const [message, setMessage] = useState("Loading dictionary…");
  const [recordedStats, setRecordedStats] = useState(false);
  const elapsedRef = useRef(0),
    recordedRef = useRef(false);
  const apiBase = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");

  const lightningSession = useMemo<WordSlideLightningSession | null>(() => {
    const started = playing || wasStopped || moves.length > 0 || elapsedMs > 0;
    if (!started || stages.length !== 10 || popup) return null;
    const finished = completed === 10 || (pace === "timed" && remaining === 0);
    return {
      rulesVersion: WORD_SLIDE_LIGHTNING_RULES_VERSION,
      pace,
      stages: stages.map((item) => ({ word: item.word, initialBoard: clone(item.initialBoard) })),
      stage,
      completed,
      board: clone(board),
      moves: moves.map((move) => ({ ...move, from: { ...move.from }, to: { ...move.to } })),
      remainingMs: remaining,
      elapsedMs,
      score,
      completedWords: completedWords.map((item) => ({ ...item })),
      status: finished ? "completed" : playing ? "playing" : "stopped",
      recordedStats,
      postingEligible,
      attemptId,
      boardId,
    };
  }, [attemptId, board, boardId, completed, completedWords, elapsedMs, moves, pace, playing, popup, postingEligible, recordedStats, remaining, score, stage, stages, wasStopped]);
  const {
    savedGame: savedLightningSession,
    ready: lightningSaveReady,
    error: lightningSaveError,
  } = useLocalGameSession({
    gameId: "word-slide",
    saveKey: WORD_SLIDE_LIGHTNING_SAVE_KEY,
    rulesVersion: WORD_SLIDE_LIGHTNING_RULES_VERSION,
    game: lightningSession,
    validate: validateWordSlideLightningSession,
    status: wordSlideLightningSaveStatus,
    progressLabel: lightningSession ? `Stage ${Math.min(stage + 1, stages.length)} of ${stages.length}` : undefined,
  });
  const hasResumableLightningSession = lightningSaveReady
    && savedLightningSession !== null
    && savedLightningSession.status !== "completed"
    && lightningSession === null;

  useEffect(() => {
    let cancelled = false;
    void Promise.all([loadGameWordSet(), loadWordDefinitions()]).then(([gameWords, wordDefinitions]) => {
      if (!cancelled) {
        setWords(gameWords);
        setDefinitions(wordDefinitions);
        setMessage("Lightning is ready.");
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(() => {
    if (!playing || popup) return;
    const timer = window.setInterval(() => {
      elapsedRef.current += 100;
      setElapsedMs(elapsedRef.current);
      if (pace === "casual") return;
      elapsedRef.current = Math.min(ROUND_MS, elapsedRef.current);
      const next = ROUND_MS - elapsedRef.current;
      setRemaining(next);
      setMusicTimeRemaining(next, ROUND_MS);
      if (!next) {
        setPlaying(false);
        setBoard(revealWord(stages[stage]!.word));
        setPhrase(phrases[Math.floor(Math.random() * phrases.length)]!);
        setCelebrating(true);
      }
    }, 100);
    return () => window.clearInterval(timer);
  }, [pace, playing, popup, setMusicTimeRemaining, stage, stages]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (new URLSearchParams(window.location.search).get("pace") === "casual") setPace("casual");
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (!celebrating) return;
    const animation = window.setInterval(
      () => setCelebrationFrame((value) => value + 1),
      180,
    );
    const finish = window.setTimeout(() => {
      setCelebrating(false);
      setShowScore(true);
      setShowInterstitial(recordCompletedGameForInterstitial());
    }, 10_000);
    return () => {
      window.clearInterval(animation);
      window.clearTimeout(finish);
    };
  }, [celebrating]);
  useEffect(() => {
    setGameplayActive(playing);
    return () => setGameplayActive(false);
  }, [playing, setGameplayActive]);
  useEffect(() => {
    if (!showScore || recordedRef.current || !postingEligible || !attemptId) return;
    recordedRef.current = true;
    setRecordedStats(true);
    const longestWord = completedWords.reduce(
      (longest, item) => item.word.length > longest.length ? item.word : longest,
      "",
    );
    recordRound(score, completed, 0, "lightning", longestWord, completedWords.map((item) => item.length), false);
  }, [attemptId, completed, completedWords, postingEligible, recordRound, score, showScore]);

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
        challenge.difficulty !== "lightning" ||
        challenge.lightningStages.length !== 10
      ) {
        setMessage("This is not a Lightning challenge.");
        return;
      }
      setStages(challenge.lightningStages);
      setPace(challenge.rulesVersion?.startsWith("casual-") ? "casual" : "timed");
      setBoard(emptyBoard());
      setBoardId(challenge.id);
      setAttemptId(null);
      setMessage("Challenge ready.");
    },
    [apiBase],
  );
  useEffect(() => {
    const id = new URLSearchParams(location.search).get("board");
    const timer = id
      ? window.setTimeout(() => void loadChallenge(id), 0)
      : null;
    return () => {
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [loadChallenge]);

  const startGame = async (forceNew = false) => {
    if (!words) return;
    if (!forceNew && hasResumableLightningSession
      && !window.confirm("Start a new Lightning game and replace the saved session on this device?")) return;
    const next =
      !forceNew && boardId && stages.length === 10 ? stages : generateStages(words, definitions);
    setPreparingGame(true);
    const reserved = await reserveGameAttempt(
      apiBase,
      !forceNew && boardId
        ? { difficulty: "lightning", postedBoardId: boardId }
        : { difficulty: "lightning", lightningStages: next },
    );
    setPreparingGame(false);
    if (forceNew) setBoardId(null);
    setStages(next);
    setBoard(clone(next[0]!.initialBoard));
    setStage(0);
    setCompleted(0);
    setCompletedWords([]);
    setMoves([]);
    setRemaining(ROUND_MS);
    setScore(0);
    setSelected(null);
    setPopup(null);
    setCelebrating(false);
    setShowScore(false);
    setAttemptId(reserved);
    setPostingEligible(Boolean(reserved));
    elapsedRef.current = 0;
    setElapsedMs(0);
    recordedRef.current = false;
    setRecordedStats(false);
    setPlaying(true);
    setWasStopped(false);
    setMessage(
      reserved
        ? "Arrange all letters into one valid word."
        : "You can play, but this round cannot be posted because a first-attempt reservation was unavailable.",
    );
  };
  const endRound = (finalScore: number) => {
    if (pace === "casual" && elapsedRef.current > CASUAL_POST_LIMIT_MS) {
      setPostingEligible(false);
      setMessage("Casual games lasting more than 10 minutes cannot be posted.");
    }
    setScore(finalScore);
    setPlaying(false);
    setPhrase(phrases[finalScore % phrases.length]!);
    setCelebrating(true);
  };
  const stopGame = () => {
    void invalidateGameAttempt(apiBase, attemptId);
    setPlaying(false);
    setWasStopped(true);
    setPostingEligible(false);
    setAttemptId(null);
    setMessage("Game stopped. Resumed games cannot be posted. Resume or start a new game.");
  };
  const resumeGame = () => {
    if ((pace === "casual" || elapsedRef.current < ROUND_MS) && completed < 10) {
      setPlaying(true);
      setWasStopped(false);
      setMessage("Game resumed.");
    }
  };
  const resumeSavedGame = () => {
    if (!savedLightningSession || savedLightningSession.status === "completed") return;
    const resumed = resumeWordSlideLightningSession(savedLightningSession);
    void invalidateGameAttempt(apiBase, savedLightningSession.attemptId);
    setPace(resumed.pace);
    setStages(resumed.stages.map((item) => ({ word: item.word, initialBoard: clone(item.initialBoard) })));
    setStage(resumed.stage);
    setCompleted(resumed.completed);
    setBoard(clone(resumed.board));
    setSelected(null);
    setMoves(resumed.moves.map((move) => ({ ...move, from: { ...move.from }, to: { ...move.to } })));
    setRemaining(resumed.remainingMs);
    elapsedRef.current = resumed.elapsedMs;
    setElapsedMs(resumed.elapsedMs);
    setScore(resumed.score);
    setCompletedWords(resumed.completedWords.map((item) => ({ ...item })));
    setPostingEligible(false);
    setAttemptId(null);
    setPlaying(false);
    setWasStopped(true);
    setPopup(null);
    setCelebrating(false);
    setShowScore(false);
    recordedRef.current = resumed.recordedStats;
    setRecordedStats(resumed.recordedStats);
    setBoardId(resumed.boardId);
    setMessage("Saved game restored. Restored games cannot be posted.");
  };
  const moveTile = (row: number, col: number) => {
    if (!playing || popup) return;
    if (board[row]![col]) {
      setSelected({ r: row, c: col });
      return;
    }
    if (!selected || !canReach(board, selected, { r: row, c: col })) return;
    const next = clone(board);
    next[row]![col] = next[selected.r]![selected.c];
    next[selected.r]![selected.c] = null;
    setMoves((current) => [
      ...current,
      {
        stage,
        from: selected,
        to: { r: row, c: col },
        elapsedMs: elapsedRef.current,
      },
    ]);
    setBoard(next);
    setSelected(null);
    const formedWord = words ? solvedWord(next, stage + 2, words) : undefined;
    if (!formedWord) return;
    triggerWordHaptic(hapticsEnabled);
    const length = stage + 2,
      nextCompleted = stage + 1,
      nextScore = score + scoreWordLength(length) + 1000;
    setCompleted(nextCompleted);
    setCompletedWords((current) => [
      ...current,
      {
        word: formedWord,
        length,
        wordPoints: scoreWordLength(length),
        stageBonus: 1000,
      },
    ]);
    setScore(nextScore);
    setPopup(`${length}-letter word completed!`);
    window.setTimeout(() => {
      setPopup(null);
      if (nextCompleted === 10)
        endRound(nextScore + 10_000 + (pace === "timed" ? Math.floor(remaining / 1000) * 500 : 0));
      else {
        setStage(nextCompleted);
        setBoard(clone(stages[nextCompleted]!.initialBoard));
      }
    }, PAUSE_MS);
  };
  const publish = async () => {
    if (pace === "casual" && elapsedRef.current > CASUAL_POST_LIMIT_MS) {
      setPostingEligible(false);
      setMessage("Casual games lasting more than 10 minutes cannot be posted.");
      return;
    }
    if (!apiBase || !showScore || !postingEligible) {
      setMessage("Only the first attempt at a game can be posted.");
      return;
    }
    const path = boardId ? `/posted-boards/${boardId}/runs` : "/posted-boards";
    const body = boardId
      ? { attemptId, lightningMoves: moves, elapsedMs: pace === "casual" ? Math.max(ROUND_MS, elapsedRef.current) : elapsedRef.current }
      : {
          attemptId,
          initialBoard: stages[0]!.initialBoard,
          lightningStages: stages,
          difficulty: "lightning",
          lightningMoves: moves,
          elapsedMs: pace === "casual" ? Math.max(ROUND_MS, elapsedRef.current) : elapsedRef.current,
          rulesVersion: pace === "casual" ? "casual-lightning-1" : "lightning-1",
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
      setMessage("Could not post this challenge.");
      return;
    }
    const result = (await response.json()) as { id: string };
    setBoardId(boardId ?? result.id);
    setPostingEligible(false);
    setMessage("Challenge posted and ready to share.");
  };

  const tiles = useMemo(
    () => board.flatMap((row, r) => row.map((cell, c) => ({ cell, r, c }))),
    [board],
  );
  const letters = tiles.filter(({ cell }) => cell);
  const hasStarted = remaining < ROUND_MS || moves.length > 0;
  const maximized = playing || celebrating;
  const boardSize = {
    width: maximized
      ? "min(calc(100vw - 1rem), calc((100dvh - 6.5rem - env(safe-area-inset-top) - env(safe-area-inset-bottom)) * 7 / 11))"
      : "min(calc(100vw - 1rem), calc((100dvh - 15rem) * 7 / 11))",
    aspectRatio: "7 / 11",
    marginInline: "auto",
  } as const;

  return (
    <div
      className={`outline-none mx-auto w-full rounded-xl ring-1 ring-zinc-800 ${maximized ? "fixed inset-0 z-50 flex flex-col overflow-hidden rounded-none bg-[#0a0a0f] px-2 pb-[var(--tinesty-navigation-offset)] pt-[max(.5rem,env(safe-area-inset-top))]" : "p-3"}`}
    >
      <InterstitialAdPlaceholder open={showInterstitial} onClose={() => setShowInterstitial(false)} />
      {definitionWord && (
        <div className="fixed inset-0 z-[90] grid place-items-center bg-black/75 p-5" role="dialog" aria-modal="true" aria-labelledby="definition-title" onClick={() => setDefinitionWord(null)}>
          <div className="w-full max-w-sm rounded-2xl bg-zinc-900 p-5 ring-1 ring-zinc-700" onClick={(event) => event.stopPropagation()}>
            <h2 id="definition-title" className="text-xl font-bold text-emerald-400">{definitionWord.toUpperCase()}</h2>
            <p className="mt-3 text-sm leading-6 text-zinc-300">{definitions[definitionWord] ?? "A definition is not available in the bundled WordNet dictionary."}</p>
            <button type="button" onClick={() => setDefinitionWord(null)} className="mt-5 w-full rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white">Close</button>
          </div>
        </div>
      )}
      {popup && (
        <div
          className="pointer-events-none fixed inset-0 z-[80] grid place-items-center bg-black/35"
          role="status"
        >
          <div className="rounded-2xl bg-amber-400 px-7 py-5 text-center text-2xl font-black text-zinc-950 ring-4 ring-amber-200">
            {popup}
            <span className="mt-1 block text-xs uppercase tracking-widest">
              Timer paused
            </span>
          </div>
        </div>
      )}
      {celebrating && (
        <div className="end-good-job" role="status">
          {phrase}
        </div>
      )}

      {!maximized && !showScore && <GamePaceToggle pace={pace} onChange={setPace} />}

      {!maximized && !showScore && (
        <fieldset className="mb-4">
          <legend className="sr-only">Challenge level</legend>
          <div className="grid grid-cols-6 gap-1.5">
            <Link
              href={`/game?difficulty=easy&pace=${pace}`}
              className="rounded-lg px-1 py-2 text-center text-sm font-semibold text-zinc-400 ring-1 ring-zinc-700"
            >
              Easy
            </Link>
            <Link
              href={`/game?difficulty=medium&pace=${pace}`}
              className="rounded-lg px-1 py-2 text-center text-sm font-semibold text-zinc-400 ring-1 ring-zinc-700"
            >
              Medium
            </Link>
            <Link
              href={`/game?difficulty=hard&pace=${pace}`}
              className="rounded-lg px-1 py-2 text-center text-sm font-semibold text-zinc-400 ring-1 ring-zinc-700"
            >
              Hard
            </Link>
            <span className="rounded-lg bg-violet-600 px-1 py-2 text-center text-sm font-semibold text-white ring-1 ring-violet-400">
              Lightning
            </span>
            <Link
              href="/game/waterfall"
              className="rounded-lg px-1 py-2 text-center text-sm font-semibold text-zinc-400 ring-1 ring-zinc-700"
            >
              Waterfall
            </Link>
          </div>
        </fieldset>
      )}

      {!maximized && !showScore && (
        <details className="group mb-4 rounded-lg bg-zinc-950/70 ring-1 ring-zinc-800">
          <summary className="cursor-pointer list-none px-3 py-2 text-center text-sm text-zinc-400">
            How to play <span className="inline-block transition group-open:rotate-180">⌄</span>
          </summary>
          <p className="border-t border-zinc-800 p-3 text-sm leading-5 text-zinc-500">
            Complete one word at each stage, beginning with a 2-letter word and increasing through 11 letters. Move letters through open spaces; completing a stage pauses the timer briefly and advances to the next word. Finish all 10 stages before time runs out for the completion bonus.
          </p>
        </details>
      )}

      {!maximized && !showScore && hasResumableLightningSession && savedLightningSession && (
        <section className="mb-4 rounded-xl bg-cyan-950/35 p-3 ring-1 ring-cyan-700/60">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-cyan-100">Saved Lightning game</p>
              <p className="mt-0.5 text-xs text-cyan-200/70">Stage {savedLightningSession.stage + 1} of 10 · {savedLightningSession.moves.length} moves</p>
            </div>
            <button type="button" onClick={resumeSavedGame} className="rounded-lg bg-cyan-600 px-3 py-2 text-sm font-bold text-white ring-1 ring-cyan-400">Resume</button>
          </div>
        </section>
      )}
      {!maximized && lightningSaveError && (
        <p className="mb-4 rounded-xl bg-rose-950/55 px-3 py-2 text-xs font-semibold text-rose-200 ring-1 ring-rose-800">{lightningSaveError}</p>
      )}

      {!showScore && (
        <div
          className={`flex items-center justify-center gap-2 ${maximized ? "mb-1" : "mb-4"}`}
        >
          {hasStarted && (
            <strong className="rounded-lg bg-zinc-900 px-3 py-1.5 font-mono text-white ring-1 ring-zinc-800">
              {pace === "casual" ? "Casual" : formatTime(remaining)}
            </strong>
          )}
          {hasStarted && (
            <span className="rounded-lg bg-zinc-900 px-2 py-1.5 text-xs text-emerald-400 ring-1 ring-zinc-800">
              Stage {stage + 1}/10 · {score.toLocaleString()} pts
            </span>
          )}
          {playing ? (
            <button
              type="button"
              onClick={stopGame}
              className="rounded-lg bg-amber-900/80 px-3 py-1.5 text-xs font-medium text-amber-100 ring-1 ring-amber-700"
            >
              Stop
            </button>
          ) : hasStarted || wasStopped ? (
            <>
              <button
                type="button"
                onClick={resumeGame}
                className="rounded-lg bg-violet-600 px-3 py-2 text-sm font-medium text-white"
              >
                Resume
              </button>
              <button
                type="button"
                onClick={() => void startGame(true)}
                disabled={preparingGame}
                className="rounded-lg bg-zinc-800 px-3 py-2 text-sm font-medium text-white ring-1 ring-zinc-700"
              >
                {preparingGame ? "Preparing…" : "New Game"}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => void startGame()}
              disabled={!words || preparingGame}
              className="rounded-lg bg-violet-600 px-3 py-2 text-sm font-medium text-white disabled:opacity-40"
            >
              {preparingGame ? "Preparing…" : "Start game"}
            </button>
          )}
        </div>
      )}

      {!maximized && !showScore && (
        <p className="mb-3 text-center text-sm text-zinc-500">
          {hasStarted
            ? message
            : "Move letters through open spaces to form one complete word per stage."}
        </p>
      )}

      {playing && stages[stage] && definitions[stages[stage]!.word] && (
        <p className="mb-2 max-h-12 overflow-y-auto rounded-lg bg-sky-950/70 px-3 py-2 text-center text-xs leading-4 text-sky-100 ring-1 ring-sky-800">
          <strong>Definition:</strong>{" "}
          {hideAnswerInDefinition(
            definitions[stages[stage]!.word]!,
            stages[stage]!.word,
          )}
        </p>
      )}
      {!showScore && (
        <div className="relative min-h-0 shrink" style={boardSize}>
          <div className="theme-game-board grid h-full w-full grid-cols-7 grid-rows-11 gap-[clamp(2px,.9vw,4px)]">
            {tiles.map(({ cell, r, c }, index) => {
              const key = `${r},${c}`;
              const active =
                celebrating &&
                cell &&
                (celebrationFrame - index + letters.length) %
                  Math.max(1, letters.length) <
                  Math.min(7, letters.length);
              return (
                <button
                  key={key}
                  type="button"
                  disabled={!playing || Boolean(popup)}
                  onClick={() => moveTile(r, c)}
                  aria-label={cell ? `Letter ${cell}` : "Empty"}
                  aria-pressed={cell ? selected?.r === r && selected.c === c : undefined}
                  data-selected={cell ? selected?.r === r && selected.c === c : undefined}
                  className={`flex h-full min-h-0 min-w-0 w-full items-center justify-center rounded-md text-sm font-semibold transition-all select-none touch-manipulation ${cell ? `tinesty-raised-tile tinesty-tile-button bg-zinc-800 text-zinc-100 hover:bg-zinc-700 ${selected?.r === r && selected.c === c ? "" : "theme-game-tile"}` : "cursor-pointer bg-zinc-900/80 ring-1 ring-dashed ring-zinc-700 hover:bg-zinc-900"} ${!playing && !celebrating ? "cursor-not-allowed opacity-50" : ""} ${selected?.r === r && selected.c === c ? "relative z-10 bg-violet-600 text-white ring-2 ring-violet-300" : ""} ${active ? "end-rainbow-active-tile" : ""}`}
                  style={
                    active
                      ? ({
                          "--rainbow-hue": `${celebrationFrame * 51}`,
                        } as CSSProperties)
                      : undefined
                  }
                >
                  {cell}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {showScore && (
        <>
          <div className="mb-4 grid grid-cols-6 gap-1.5">
            <Link
              href="/game?difficulty=easy"
              className="rounded-lg px-1 py-2 text-center text-sm text-zinc-400 ring-1 ring-zinc-700"
            >
              Easy
            </Link>
            <Link
              href="/game?difficulty=medium"
              className="rounded-lg px-1 py-2 text-center text-sm text-zinc-400 ring-1 ring-zinc-700"
            >
              Medium
            </Link>
            <Link
              href="/game?difficulty=hard"
              className="rounded-lg px-1 py-2 text-center text-sm text-zinc-400 ring-1 ring-zinc-700"
            >
              Hard
            </Link>
            <span className="rounded-lg bg-violet-600 px-1 py-2 text-center text-sm font-semibold text-white">
              Lightning
            </span>
            <Link
              href="/game/waterfall"
              className="rounded-lg px-1 py-2 text-center text-sm text-zinc-400 ring-1 ring-zinc-700"
            >
              Waterfall
            </Link>
          </div>
          <section className="mx-auto mb-4 w-full max-w-md rounded-xl bg-zinc-900 p-4 text-center ring-1 ring-zinc-700">
            <h2 className="font-semibold text-white">Round score</h2>
            <p className="my-2 text-3xl font-bold text-emerald-400">
              {score.toLocaleString()}
            </p>
            <p className="text-sm text-zinc-400">
              {completed} of 10 words completed
            </p>
            <ul className="mt-3 space-y-1 border-t border-zinc-800 pt-3 text-left text-xs">
              {completedWords.map((item, index) => (
                <li
                  key={`${item.word}-${index}`}
                  className="flex justify-between text-zinc-300"
                >
                  <span>
                    <button type="button" onClick={() => setDefinitionWord(item.word)} className="font-semibold text-sky-300 underline decoration-dotted underline-offset-2">
                      {item.word.toUpperCase()}
                    </button>{" "}
                    <span className="text-zinc-500">
                      ({item.length} letters)
                    </span>
                  </span>
                  <span className="text-emerald-400">
                    {item.wordPoints.toLocaleString()} +{" "}
                    {item.stageBonus.toLocaleString()} ={" "}
                    {(item.wordPoints + item.stageBonus).toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
            {completed < 10 && stages[stage] && (
              <div className="mt-3 rounded-lg bg-amber-950/50 p-3 text-sm text-amber-200">
                <p>Unfinished word: <button type="button" onClick={() => setDefinitionWord(stages[stage]!.word)} className="font-bold underline decoration-dotted underline-offset-2">{stages[stage]!.word.toUpperCase()}</button></p>
                <p className="mt-2 text-xs leading-5 text-amber-100/80">{definitions[stages[stage]!.word] ?? "A definition is not available in the bundled WordNet dictionary."}</p>
              </div>
            )}
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void publish()}
                disabled={!postingEligible}
                className="rounded-lg bg-emerald-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-40"
              >
                {boardId ? "Post score" : "Post challenge"}
              </button>
              <button
                type="button"
                onClick={() => void startGame()}
                disabled={preparingGame}
                className="rounded-lg bg-violet-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-40"
              >
                {preparingGame ? "Preparing…" : "New game"}
              </button>
            </div>
            {!postingEligible && (
              <p className="mt-3 text-xs text-amber-400">
                Only a reserved first attempt can be posted.
              </p>
            )}
            <p className="mt-2 text-xs text-zinc-500">{message}</p>
          </section>
        </>
      )}
    </div>
  );
}
