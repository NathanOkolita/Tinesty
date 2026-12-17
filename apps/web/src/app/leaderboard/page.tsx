"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { type AccomplishmentMode, useAppState } from "@/components/AppState";
import { LOCAL_STORAGE_KEYS } from "@/lib/storageCompatibility";
import { LocalCareerDashboard } from "@/components/LocalCareerDashboard";

const apiBase = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");
const shareBase = process.env.NEXT_PUBLIC_SHARE_BASE_URL?.replace(/\/$/, "");
type Board = {
  id: string;
  difficulty: string;
  publisher: { alias: string };
  runs: Array<{ score: number; wordCount: number }>;
  _count: { runs: number };
};
type Entry = {
  id: string;
  score: number;
  wordCount: number;
  longestWord?: string;
  player: { alias: string };
  board: { id: string; difficulty: string };
};
type Friend = {
  id: string;
  alias: string;
  accomplishments: {
    postedGames: number;
    bestScore: number;
    averageScore: number;
    totalWords: number;
    averageWords: number;
  };
};
type FriendRequest = { id: string; player: { id: string; alias: string } };
type SocialData = {
  friends: Friend[];
  incoming: FriendRequest[];
  outgoing: FriendRequest[];
};
type SharedBoard = {
  id: string;
  sender: { alias: string };
  board: {
    id: string;
    difficulty: string;
    runs: Array<{ score: number; wordCount: number }>;
  };
};
const playHref = (id: string, difficulty: string) =>
  `${difficulty === "lightning" ? "/game/lightning" : difficulty === "waterfall" ? "/game/waterfall" : "/game"}?board=${encodeURIComponent(id)}`;

function developmentHeaders(json = false): HeadersInit {
  const storageKey = LOCAL_STORAGE_KEYS.developmentPlayerKey;
  let key = localStorage.getItem(storageKey);
  if (!key) {
    key = crypto.randomUUID();
    localStorage.setItem(storageKey, key);
  }
  return {
    "x-development-player-key": key,
    ...(json ? { "content-type": "application/json" } : {}),
  };
}

export default function LeaderboardPage() {
  const { stats } = useAppState();
  const [tab, setTab] = useState<"local" | "boards" | "friends" | "friendScores" | "all">(
    "local",
  );
  const [localMode, setLocalMode] = useState<AccomplishmentMode>("easy");
  const [boards, setBoards] = useState<Board[]>([]);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [longestEntries, setLongestEntries] = useState<Entry[]>([]);
  const [leaderboardPeriod, setLeaderboardPeriod] = useState<"daily" | "weekly" | "monthly" | "all-time">("daily");
  const [friendEntries, setFriendEntries] = useState<Entry[]>([]);
  const [social, setSocial] = useState<SocialData>({
    friends: [],
    incoming: [],
    outgoing: [],
  });
  const [sharedBoards, setSharedBoards] = useState<SharedBoard[]>([]);
  const [me, setMe] = useState<{ alias: string; friendCode: string } | null>(
    null,
  );
  const [friendCode, setFriendCode] = useState("");
  const [query, setQuery] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [message, setMessage] = useState(
    apiBase ? "Loading posted boards…" : "Posting service is not configured.",
  );
  const [socialMessage, setSocialMessage] = useState("");

  const loadBoards = useCallback(async (search = "", level = "") => {
    if (!apiBase) return;
    setMessage("Finding posted boards…");
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("q", search.trim());
      if (level) params.set("difficulty", level);
      const response = await fetch(`${apiBase}/posted-boards?${params}`);
      if (!response.ok) throw new Error();
      const result = (await response.json()) as Board[];
      setBoards(result);
      setMessage(result.length ? "" : "No posted boards match that search.");
    } catch {
      setMessage("Posted boards are currently unavailable.");
    }
  }, []);

  const loadSocial = useCallback(async () => {
    if (!apiBase) return;
    try {
      const headers = developmentHeaders();
      const responses = await Promise.all(
        ["me", "friends", "leaderboard", "shared-boards"].map((path) =>
          fetch(`${apiBase}/social/${path}`, { headers }),
        ),
      );
      if (!responses.every((response) => response.ok)) throw new Error();
      setMe(await responses[0]!.json());
      setSocial(await responses[1]!.json());
      setFriendEntries(await responses[2]!.json());
      setSharedBoards(await responses[3]!.json());
    } catch {
      setSocialMessage("Friend information is currently unavailable.");
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadBoards();
      void loadSocial();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadBoards, loadSocial]);

  useEffect(() => {
    if (!apiBase) return;
    const path = leaderboardPeriod === "all-time"
      ? "/posted-boards/leaderboard/all-time"
      : `/leaderboards/${leaderboardPeriod}`;
    void fetch(`${apiBase}${path}`).then(async (response) => {
      if (!response.ok) return;
      if (leaderboardPeriod === "all-time") {
        setEntries((await response.json()) as Entry[]);
        setLongestEntries([]);
      } else {
        const result = (await response.json()) as { scores: Entry[]; longestWords: Entry[] };
        setEntries(result.scores);
        setLongestEntries(result.longestWords);
      }
    });
  }, [leaderboardPeriod]);

  const search = (event: FormEvent) => {
    event.preventDefault();
    void loadBoards(query, difficulty);
  };
  const addFriend = async (event: FormEvent) => {
    event.preventDefault();
    if (!apiBase || !friendCode.trim()) return;
    const response = await fetch(`${apiBase}/social/friend-requests`, {
      method: "POST",
      headers: developmentHeaders(true),
      body: JSON.stringify({ friendCode: friendCode.trim() }),
    });
    const result = (await response.json().catch(() => ({}))) as {
      message?: string;
      alias?: string;
    };
    setSocialMessage(
      response.ok
        ? `Friend request sent to ${result.alias}.`
        : (result.message ?? "Unable to send friend request."),
    );
    if (response.ok) {
      setFriendCode("");
      await loadSocial();
    }
  };
  const acceptFriend = async (id: string) => {
    if (!apiBase) return;
    await fetch(`${apiBase}/social/friend-requests/${id}/accept`, {
      method: "POST",
      headers: developmentHeaders(),
    });
    await loadSocial();
  };
  const removeFriend = async (id: string) => {
    if (!apiBase || !window.confirm("Remove this friend?")) return;
    await fetch(`${apiBase}/social/friends/${id}`, {
      method: "DELETE",
      headers: developmentHeaders(),
    });
    await loadSocial();
  };
  const shareDirectly = async (boardId: string, friendId: string) => {
    if (!apiBase || !friendId) return;
    const response = await fetch(`${apiBase}/social/boards/${boardId}/share`, {
      method: "POST",
      headers: developmentHeaders(true),
      body: JSON.stringify({ friendId }),
    });
    setSocialMessage(
      response.ok
        ? "Board shared with your friend."
        : "Unable to share that board.",
    );
  };
  const shareOutsideApp = async (board: Board) => {
    const url = shareBase
      ? `${shareBase}${playHref(board.id, board.difficulty)}`
      : undefined;
    const data = {
      title: "Word Slide challenge",
      text: `Can you beat ${board.publisher.alias}'s board? Code: ${board.id}`,
      ...(url ? { url } : {}),
    };
    if (navigator.share) await navigator.share(data).catch(() => undefined);
    else await navigator.clipboard.writeText(url ?? board.id);
  };
  const scoreList = (scores: Entry[]) =>
    scores.length ? (
      <ol className="space-y-2">
        {scores.map((entry, index) => (
          <li
            key={entry.id}
            className="flex items-center gap-3 rounded-xl bg-zinc-900 p-4 ring-1 ring-zinc-800"
          >
            <span className="w-7 text-center font-semibold text-zinc-500">
              {index + 1}
            </span>
            <span className="min-w-0 flex-1">
              <strong className="block truncate text-white">
                {entry.player.alias}
              </strong>
              <Link
                href={playHref(entry.board.id, entry.board.difficulty)}
                className="text-xs text-violet-300"
              >
                Play this {entry.board.difficulty} board
              </Link>
            </span>
            <span className="text-right">
              <strong className="block tabular-nums text-emerald-400">
                {entry.score.toLocaleString()}
              </strong>
              <span className="text-xs text-zinc-500">
                {entry.wordCount} words
              </span>
            </span>
          </li>
        ))}
      </ol>
    ) : (
      <p className="rounded-xl bg-zinc-900 p-5 text-center text-sm text-zinc-500 ring-1 ring-zinc-800">
        No posted scores yet.
      </p>
    );
  const localStats = stats.byMode[localMode];
  const localAverageScore = localStats.gamesPlayed ? Math.round(localStats.totalScore / localStats.gamesPlayed) : 0;
  const localAverageWords = localStats.gamesPlayed ? localStats.totalWords / localStats.gamesPlayed : 0;

  return (
    <main className="mx-auto min-h-dvh w-full max-w-2xl px-4 pb-[var(--tinesty-navigation-offset)] pt-[max(1rem,env(safe-area-inset-top))]">
      <h1 className="mb-5 text-2xl font-semibold text-white">Statistics & leaderboards</h1>
      <div className="mb-4 grid grid-cols-2 gap-1 rounded-lg bg-zinc-900 p-1 ring-1 ring-zinc-800 sm:grid-cols-5">
        {(
          [
            ["local", "My stats"],
            ["boards", sharedBoards.length ? `Challenges (${sharedBoards.length})` : "Challenges"],
            ["friends", "Friends"],
            ["friendScores", "Friend scores"],
            ["all", "Leaderboards"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-md px-2 py-2 text-sm ${tab === key ? "bg-violet-600 text-white" : "text-zinc-400"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {socialMessage && (
        <p className="mb-3 rounded-lg bg-sky-950 p-3 text-sm text-sky-200 ring-1 ring-sky-800">
          {socialMessage}
        </p>
      )}
      {tab === "local" && (
        <section>
          <LocalCareerDashboard />
          <h2 className="mb-3 font-semibold text-white">Word Slide statistics</h2>
          <div className="mb-3 grid grid-cols-5 gap-1.5" role="tablist" aria-label="Local statistics mode">
            {(["easy", "medium", "hard", "lightning", "waterfall"] as AccomplishmentMode[]).map((mode) => (
              <button key={mode} type="button" role="tab" aria-selected={localMode === mode} onClick={() => setLocalMode(mode)} className={`rounded-lg px-1 py-2 text-xs font-medium capitalize ring-1 ${localMode === mode ? "bg-violet-600 text-white ring-violet-400" : "bg-zinc-900 text-zinc-400 ring-zinc-700"}`}>{mode}</button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[
              ["Games played", localStats.gamesPlayed.toLocaleString()],
              ["Best score", localStats.bestScore.toLocaleString()],
              ["Average score", localAverageScore.toLocaleString()],
              ["Words found", localStats.totalWords.toLocaleString()],
              ["Average words", localAverageWords.toLocaleString(undefined, { maximumFractionDigits: 1 })],
              ["Longest word", localStats.longestWord || "—"],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl bg-zinc-900 p-4 ring-1 ring-zinc-800">
                <p className="text-2xl font-semibold tabular-nums text-emerald-400">{value}</p>
                <p className="mt-1 text-xs text-zinc-500">{label}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-center text-xs text-zinc-600">Stored only on this device.</p>
          <section className="mt-5 rounded-xl bg-zinc-900 p-4 ring-1 ring-zinc-800">
            <h2 className="font-semibold text-white">Trophies</h2>
            <p className="mt-1 text-xs text-zinc-500">Earned only on the first play of a board.</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {[5, 6, 7, 8, 9, 10, 11].map((length) => {
                const earned = stats.trophyWordLengths.includes(length);
                const medal = length <= 8 ? "🥉" : length <= 10 ? "🥈" : "🥇";
                return <div key={length} className={`rounded-lg p-3 text-center ring-1 ${earned ? "bg-zinc-800 text-white ring-zinc-600" : "bg-zinc-950 text-zinc-600 ring-zinc-800 opacity-55"}`}><span className="text-2xl">{medal}</span><span className="mt-1 block text-xs">{length}-letter word</span></div>;
              })}
              <div className={`rounded-lg p-3 text-center ring-1 ${stats.boardCompleted ? "bg-zinc-800 text-white ring-amber-500" : "bg-zinc-950 text-zinc-600 ring-zinc-800 opacity-55"}`}><span className="text-2xl">🏅</span><span className="mt-1 block text-xs">Board completed</span></div>
            </div>
          </section>
        </section>
      )}
      {tab === "boards" && (
        <>
          <section className="mb-5 rounded-xl bg-sky-950/40 p-4 ring-1 ring-sky-900">
            <h2 className="text-base font-semibold text-white">Shared with you</h2>
            <p className="mt-1 text-xs text-sky-300/80">
              Accepting opens the exact board your friend played. Your first attempt is the only one eligible to post.
            </p>
            {sharedBoards.length > 0 ? (
              <div className="space-y-2">
                {sharedBoards.map((share) => (
                  <div
                    key={share.id}
                    className="mt-3 rounded-lg bg-zinc-950/70 p-3 text-sm ring-1 ring-sky-800"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span>
                      <b className="block text-sky-100">{share.sender.alias}</b>
                      <span className="text-xs text-sky-300">
                          challenged you to a {share.board.difficulty} board
                      </span>
                      </span>
                      {share.board.runs[0] && (
                        <span className="text-right text-xs text-zinc-500">
                          Score to beat
                          <strong className="block text-emerald-400">{share.board.runs[0].score.toLocaleString()}</strong>
                        </span>
                      )}
                    </div>
                    <Link
                      href={playHref(share.board.id, share.board.difficulty)}
                      className="mt-3 block rounded-lg bg-violet-600 px-4 py-2.5 text-center font-semibold text-white"
                    >
                      Accept Challenge
                    </Link>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 rounded-lg bg-zinc-950/60 p-3 text-center text-sm text-zinc-500">
                No challenges have been shared with you yet. A friend can share any posted board directly from this screen.
              </p>
            )}
          </section>
          <h2 className="mb-2 text-sm font-semibold text-white">Find another challenge</h2>
          <form
            onSubmit={search}
            className="mb-4 grid grid-cols-[1fr_auto] gap-2"
          >
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Board code or player alias"
              className="min-w-0 rounded-lg bg-zinc-900 px-3 py-2 text-white ring-1 ring-zinc-700"
            />
            <button className="rounded-lg bg-zinc-700 px-4 text-sm text-white">
              Find
            </button>
            <select
              value={difficulty}
              onChange={(event) => {
                setDifficulty(event.target.value);
                void loadBoards(query, event.target.value);
              }}
              className="col-span-2 rounded-lg bg-zinc-900 px-3 py-2 text-sm text-zinc-300 ring-1 ring-zinc-700"
            >
              <option value="">All challenge levels</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            <option value="lightning">Lightning</option>
            <option value="waterfall">Waterfall</option>
            </select>
          </form>
          {boards.length ? (
            <ul className="space-y-3">
              {boards.map((board) => (
                <li
                  key={board.id}
                  className="rounded-xl bg-zinc-900 p-4 ring-1 ring-zinc-800"
                >
                  <div className="flex justify-between gap-3">
                    <div>
                      <strong className="text-white">
                        {board.publisher.alias}
                      </strong>
                      <p className="mt-1 text-xs uppercase text-zinc-500">
                        {board.difficulty} · {board._count.runs} players
                      </p>
                    </div>
                    {board.runs[0] && (
                      <strong className="text-emerald-400">
                        {board.runs[0].score.toLocaleString()}
                      </strong>
                    )}
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <Link
                      href={playHref(board.id, board.difficulty)}
                      className="rounded-lg bg-violet-600 px-3 py-2 text-center text-sm text-white"
                    >
                      Accept Challenge
                    </Link>
                    <button
                      type="button"
                      onClick={() => void shareOutsideApp(board)}
                      className="rounded-lg bg-zinc-700 px-3 py-2 text-sm text-white"
                    >
                      Share link
                    </button>
                  </div>
                  {social.friends.length > 0 && (
                    <div className="mt-2 flex gap-2">
                      <select
                        defaultValue=""
                        className="min-w-0 flex-1 rounded-lg bg-zinc-950 px-2 text-sm text-zinc-300 ring-1 ring-zinc-700"
                      >
                        <option value="" disabled>
                          Choose friend
                        </option>
                        {social.friends.map((friend) => (
                          <option key={friend.id} value={friend.id}>
                            {friend.alias}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={(event) => {
                          const select = event.currentTarget
                            .previousElementSibling as HTMLSelectElement;
                          void shareDirectly(board.id, select.value);
                        }}
                        className="rounded-lg bg-sky-800 px-3 py-2 text-sm text-white"
                      >
                        Send
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-xl bg-zinc-900 p-5 text-center text-sm text-zinc-500 ring-1 ring-zinc-800">
              {message}
            </p>
          )}
        </>
      )}
      {tab === "friends" && (
        <div className="space-y-4">
          <section className="rounded-xl bg-zinc-900 p-4 ring-1 ring-zinc-800">
            <h2 className="font-semibold text-white">Your profile</h2>
            {me && <p className="mt-2 break-all text-sm text-zinc-400">Username: <strong className="text-emerald-400">{me.alias}</strong></p>}
            <Link href="/settings" className="mt-3 block rounded-lg bg-violet-950 px-3 py-2.5 text-center text-sm font-medium text-violet-100 ring-1 ring-violet-700">Create or change username in Settings</Link>
          </section>
          {me && (
            <section className="rounded-xl bg-violet-950/60 p-4 ring-1 ring-violet-700">
              <p className="text-xs text-violet-300">
                Your private friend code
              </p>
              <button
                type="button"
                onClick={() =>
                  void navigator.clipboard.writeText(me.friendCode)
                }
                className="mt-1 break-all text-left font-mono text-sm text-white"
              >
                {me.friendCode}
              </button>
              <p className="mt-2 text-xs text-zinc-500">
                Share this code with someone you know. Tap it to copy.
              </p>
            </section>
          )}
          <form onSubmit={addFriend} className="flex gap-2">
            <input
              value={friendCode}
              onChange={(event) => setFriendCode(event.target.value)}
              placeholder="Enter a friend's code"
              className="min-w-0 flex-1 rounded-lg bg-zinc-900 px-3 py-2 text-white ring-1 ring-zinc-700"
            />
            <button className="rounded-lg bg-violet-600 px-4 text-sm text-white">
              Add
            </button>
          </form>
          {social.incoming.map((request) => (
            <div
              key={request.id}
              className="flex items-center justify-between rounded-lg bg-amber-950/50 p-3 ring-1 ring-amber-800"
            >
              <span className="text-sm text-amber-100">
                {request.player.alias} sent a request
              </span>
              <button
                type="button"
                onClick={() => void acceptFriend(request.id)}
                className="rounded bg-amber-700 px-3 py-1.5 text-sm text-white"
              >
                Accept
              </button>
            </div>
          ))}
          {social.outgoing.map((request) => (
            <p
              key={request.id}
              className="rounded-lg bg-zinc-900 p-3 text-sm text-zinc-500 ring-1 ring-zinc-800"
            >
              Waiting for {request.player.alias}
            </p>
          ))}
          {social.friends.map((friend) => (
            <section
              key={friend.id}
              className="rounded-xl bg-zinc-900 p-4 ring-1 ring-zinc-800"
            >
              <div className="flex justify-between">
                <strong className="text-white">{friend.alias}</strong>
                <button
                  type="button"
                  onClick={() => void removeFriend(friend.id)}
                  className="text-xs text-rose-400"
                >
                  Remove
                </button>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                <span className="text-zinc-500">
                  <b className="block text-base text-emerald-400">
                    {friend.accomplishments.bestScore.toLocaleString()}
                  </b>
                  best
                </span>
                <span className="text-zinc-500">
                  <b className="block text-base text-amber-300">
                    {friend.accomplishments.averageScore.toLocaleString()}
                  </b>
                  avg score
                </span>
                <span className="text-zinc-500">
                  <b className="block text-base text-sky-300">
                    {friend.accomplishments.averageWords}
                  </b>
                  avg words
                </span>
                <span className="text-zinc-500">
                  <b className="block text-base text-zinc-300">
                    {friend.accomplishments.postedGames}
                  </b>
                  posted games
                </span>
                <span className="col-span-2 text-zinc-500">
                  <b className="block text-base text-zinc-300">
                    {friend.accomplishments.totalWords}
                  </b>
                  posted words
                </span>
              </div>
            </section>
          ))}
          {!social.friends.length && !social.incoming.length && (
            <p className="rounded-xl bg-zinc-900 p-5 text-center text-sm text-zinc-500 ring-1 ring-zinc-800">
              Add a friend using their private code.
            </p>
          )}
        </div>
      )}
      {tab === "friendScores" && scoreList(friendEntries)}
      {tab === "all" && <section>
        <div className="mb-4 grid grid-cols-4 gap-1 rounded-lg bg-zinc-900 p-1 ring-1 ring-zinc-800">
          {(["daily", "weekly", "monthly", "all-time"] as const).map((period) => <button key={period} type="button" onClick={() => setLeaderboardPeriod(period)} className={`rounded px-1 py-2 text-xs capitalize ${leaderboardPeriod === period ? "bg-violet-600 text-white" : "text-zinc-400"}`}>{period.replace("-", " ")}</button>)}
        </div>
        <h2 className="mb-2 text-sm font-semibold text-white">High scores</h2>
        {scoreList(entries)}
        {leaderboardPeriod !== "all-time" && <><h2 className="mb-2 mt-5 text-sm font-semibold text-white">Longest words</h2>{longestEntries.length ? <ol className="space-y-2">{longestEntries.map((entry, index) => <li key={entry.id} className="flex items-center justify-between rounded-xl bg-zinc-900 p-4 ring-1 ring-zinc-800"><span><b className="mr-3 text-zinc-500">{index + 1}</b><strong className="text-white">{entry.longestWord?.toUpperCase()}</strong><span className="ml-2 text-xs text-zinc-500">{entry.player.alias}</span></span><span className="text-emerald-400">{entry.longestWord?.length} letters</span></li>)}</ol> : <p className="rounded-xl bg-zinc-900 p-4 text-sm text-zinc-500 ring-1 ring-zinc-800">No qualifying words in this period yet.</p>}</>}
      </section>}
    </main>
  );
}
