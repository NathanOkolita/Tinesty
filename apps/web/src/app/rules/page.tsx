"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { GameDisplayName } from "@/components/TinestyGameName";
import { searchGameGuides } from "@/lib/gameGuides";

export default function RulesPage() {
  const [query, setQuery] = useState("");
  const guides = useMemo(() => searchGameGuides(query), [query]);

  return (
    <main className="mx-auto min-h-dvh w-full max-w-3xl px-4 pb-[var(--tinesty-navigation-offset)] pt-[max(1rem,env(safe-area-inset-top))]">
      <p className="text-xs font-bold uppercase tracking-[0.22em] text-violet-300">Offline reference</p>
      <h1 className="mt-1 text-2xl font-semibold text-white">Rules and game guides</h1>
      <p className="mt-2 text-sm leading-6 text-zinc-400">
        These guides are bundled with Tinesty and remain available without a server connection.
      </p>

      <label className="mt-5 block">
        <span className="sr-only">Search rules</span>
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search rules, scoring, or a game name"
          className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-white outline-none placeholder:text-zinc-600 focus:border-violet-400 focus:ring-2 focus:ring-violet-500/30"
        />
      </label>

      <p className="mt-3 text-xs text-zinc-500" aria-live="polite">
        {guides.length === 1 ? "1 guide found" : `${guides.length} guides found`}
      </p>

      <div className="mt-4 space-y-4">
        {guides.map((guide) => (
          <article id={guide.gameId} key={guide.gameId} className="scroll-mt-4 rounded-2xl border border-zinc-800 bg-zinc-900/55 p-4 sm:p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <GameDisplayName name={guide.name} className="text-xl font-black text-white" />
                <p className="mt-1 text-xs uppercase tracking-wide text-emerald-300">Local guide available</p>
              </div>
              <Link href={guide.gameHref} className="shrink-0 rounded-lg bg-violet-600 px-3 py-2 text-xs font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400">
                Open game
              </Link>
            </div>
            <div className="mt-4 space-y-2">
              {guide.sections.map((section, index) => (
                <details key={section.title} open={Boolean(query.trim()) || index === 0} className="group rounded-xl bg-zinc-950/65 ring-1 ring-zinc-800">
                  <summary className="cursor-pointer list-none px-4 py-3 font-bold text-zinc-200">
                    <span className="flex items-center justify-between gap-3">
                      {section.title}
                      <span className="text-zinc-500 transition group-open:rotate-180" aria-hidden="true">⌄</span>
                    </span>
                  </summary>
                  <div className="space-y-2 border-t border-zinc-800 px-4 py-3 text-sm leading-6 text-zinc-400">
                    {section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
                  </div>
                </details>
              ))}
            </div>
          </article>
        ))}
        {guides.length === 0 && (
          <p className="rounded-2xl border border-dashed border-zinc-700 bg-zinc-900/35 p-6 text-center text-sm text-zinc-400">
            No bundled guide matches “{query.trim()}”. Try a game name or a broader rule term.
          </p>
        )}
      </div>

      <p className="mt-6 rounded-xl bg-cyan-950/25 p-4 text-xs leading-5 text-cyan-200 ring-1 ring-cyan-800/50">
        Transport Tinesty includes a guided mechanical tutorial for each preset. Open the game to use or replay it from Rules and how to play.
      </p>
    </main>
  );
}
