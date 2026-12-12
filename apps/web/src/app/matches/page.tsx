"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useLocalProfiles } from "@/components/LocalProfiles";
import { buildLocalMatchList, type LocalMatchListEntry } from "@/lib/localMatchList";
import { listLocalGameSaves } from "@/lib/localGameRepository";
import {
  currentOnlinePlatformSnapshot,
  type OnlineMatchState,
} from "@/lib/onlinePlatform";

const MATCH_SECTIONS: readonly Readonly<{
  state: OnlineMatchState;
  title: string;
  empty: string;
}>[] = [
  { state: "yourTurn", title: "Your turn", empty: "No matches need your move." },
  { state: "waiting", title: "Waiting for friends", empty: "No matches are waiting on another player." },
  { state: "invitation", title: "Invitations", empty: "No invitations." },
];

export default function MatchesPage() {
  const platform = currentOnlinePlatformSnapshot();
  const connected = platform.mode === "signedIn";
  const { activePlayer } = useLocalProfiles();
  const [localResult, setLocalResult] = useState<{
    profileId: string;
    matches: LocalMatchListEntry[];
    error: boolean;
  } | null>(null);
  useEffect(() => {
    let cancelled = false;
    void listLocalGameSaves(activePlayer.id === "guest" ? null : activePlayer.id)
      .then((saves) => {
        if (!cancelled) setLocalResult({
          profileId: activePlayer.id,
          matches: buildLocalMatchList(saves),
          error: false,
        });
      })
      .catch((error) => {
        console.error("Unable to list local matches", error);
        if (!cancelled) setLocalResult({ profileId: activePlayer.id, matches: [], error: true });
      });
    return () => { cancelled = true; };
  }, [activePlayer.id]);
  const localPlayerLabel = useMemo(() => activePlayer.displayName, [activePlayer]);
  const localReady = localResult?.profileId === activePlayer.id;
  const localMatches = localReady ? localResult.matches : [];
  const localError = localReady && localResult.error;

  return (
    <main className="mx-auto min-h-dvh w-full max-w-3xl px-4 pb-24 pt-[calc(max(0.5rem,env(safe-area-inset-top))+4.75rem)]">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.24em] text-violet-300">
          Online play
        </p>
        <h1 className="mt-1 text-2xl font-semibold text-white">Matches</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-400">
          Resume games on this device and keep multiple turn-based online games
          moving at your own pace.
        </p>
      </header>

      <section className="mt-6 rounded-2xl border border-cyan-800/50 bg-cyan-950/15 p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-semibold text-cyan-100">Games on this device</h2>
          <span className="text-xs font-medium text-cyan-300/70">{localPlayerLabel}</span>
        </div>
        {!localReady && <p className="mt-3 text-sm text-zinc-500">Checking saved games…</p>}
        {localReady && localError && (
          <p className="mt-3 text-sm text-amber-200">Saved games could not be read. They were preserved for recovery.</p>
        )}
        {localReady && !localError && localMatches.length === 0 && (
          <p className="mt-3 text-sm text-zinc-500">No games are waiting to be resumed.</p>
        )}
        {localReady && !localError && localMatches.length > 0 && (
          <ul className="mt-3 space-y-2">
            {localMatches.map((match) => (
              <li key={match.saveId}>
                <Link href={match.href} className="flex items-center justify-between gap-4 rounded-xl bg-zinc-950/70 p-4 ring-1 ring-cyan-900/60 transition hover:bg-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400">
                  <span>
                    <span className="block font-semibold text-white">{match.gameName}</span>
                    {match.progressLabel && <span className="mt-1 block text-sm font-semibold text-cyan-200">{match.progressLabel}</span>}
                    <span className="mt-1 block text-xs text-zinc-500">
                      Saved {new Date(match.updatedAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
                    </span>
                  </span>
                  <span className="rounded-lg bg-cyan-500/15 px-3 py-2 text-xs font-bold uppercase tracking-wide text-cyan-200">Resume</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {platform.source === "developmentMock" && (
        <p className="mt-5 rounded-xl border border-sky-700/50 bg-sky-950/30 p-3 text-sm text-sky-200">
          Development mock data — no account or server request is involved.
        </p>
      )}

      {!connected && (
        <section className="mt-6 rounded-2xl border border-amber-700/40 bg-amber-950/20 p-5">
          <h2 className="font-semibold text-amber-100">Online account required</h2>
          <p className="mt-1 text-sm leading-6 text-amber-200/75">
            Account sign-in is not connected in this foundation build, so no
            online match data is being requested or stored yet.
          </p>
        </section>
      )}

      {connected && (
        <div className="mt-5 grid gap-3">
          {MATCH_SECTIONS.map((section) => {
            const matches = platform.matches.filter(({ state }) => state === section.state);
            return (
              <section
                key={section.state}
                className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5"
              >
                <h2 className="font-semibold text-zinc-200">{section.title}</h2>
                {matches.length ? (
                  <ul className="mt-3 space-y-2">
                    {matches.map((match) => (
                      <li key={match.id} className="rounded-xl bg-zinc-950/70 p-4 ring-1 ring-zinc-800">
                        <span className="font-semibold text-white">{match.gameName}</span>
                        <span className="mt-1 block text-sm text-zinc-400">
                          {match.players.join(" · ")}
                        </span>
                        <span className="mt-2 block text-xs font-medium uppercase tracking-wide text-violet-300">
                          {match.updatedLabel}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-4 text-sm font-medium text-zinc-600">{section.empty}</p>
                )}
              </section>
            );
          })}
        </div>
      )}

      <Link
        href="/"
        className="mt-6 inline-flex rounded-xl bg-violet-600 px-4 py-3 font-semibold text-white transition hover:bg-violet-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
      >
        Choose a local game
      </Link>
    </main>
  );
}
