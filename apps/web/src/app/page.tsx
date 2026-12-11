import Link from "next/link";
import { ActiveLocalPlayerLink } from "@/components/ActiveLocalPlayerLink";
import { GameDisplayName } from "@/components/TinestyGameName";
import { GAME_REGISTRY, type GameRegistryEntry } from "@/lib/gameRegistry";

function GameCard({ game }: { game: GameRegistryEntry }) {
  const available = game.availability === "available";
  const inDevelopment = game.availability === "development";
  const content = (
    <>
      <span className="grid size-14 shrink-0 place-items-center rounded-2xl border border-white/15 bg-zinc-800 text-lg font-black text-emerald-300 shadow-inner">
        {game.symbol}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <GameDisplayName name={game.name} className="text-lg font-bold text-zinc-100" />
          <span className={`rounded-full px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-wide ${available ? "bg-emerald-400/15 text-emerald-300" : inDevelopment ? "bg-amber-400/15 text-amber-300" : "bg-zinc-800 text-zinc-500"}`}>
            {available ? "Play now" : inDevelopment ? "Preview" : "Planned"}
          </span>
        </span>
        <span className="mt-1 block text-sm leading-5 text-zinc-400">
          {game.description}
        </span>
      </span>
      {game.route.href && (
        <span className={`text-2xl ${inDevelopment ? "text-amber-300" : "text-emerald-400"}`} aria-hidden="true">→</span>
      )}
    </>
  );

  return game.route.href ? (
    <Link
      href={game.route.href}
      className={`flex items-center gap-4 rounded-2xl border p-4 transition focus-visible:outline-2 focus-visible:outline-offset-2 ${inDevelopment ? "border-amber-700/40 bg-amber-950/20 hover:border-amber-400 focus-visible:outline-amber-400" : "border-emerald-700/50 bg-emerald-950/25 hover:border-emerald-400 hover:bg-emerald-950/45 focus-visible:outline-emerald-400"}`}
    >
      {content}
    </Link>
  ) : (
    <article className="flex items-center gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/45 p-4 opacity-75">
      {content}
    </article>
  );
}

export default function Home() {
  const games: readonly GameRegistryEntry[] = GAME_REGISTRY;
  const availableGames = games.filter((game) => game.availability === "available");
  const previewGames = games.filter((game) => game.availability === "development");
  const plannedGames = games.filter((game) => game.availability === "planned");

  return (
    <main className="mx-auto min-h-dvh w-full max-w-5xl px-4 pb-12 pt-[calc(max(1rem,env(safe-area-inset-top))+5.5rem)]">
      <section aria-labelledby="games-heading">
        <div className="mb-5 flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.24em] text-emerald-400">
              Game library
            </p>
            <h1 id="games-heading" className="mt-1 text-2xl font-bold text-zinc-100">
              Choose a game
            </h1>
          </div>
          <Link href="/rules" className="shrink-0 rounded-lg bg-zinc-900 px-3 py-2 text-xs font-semibold text-zinc-300 ring-1 ring-zinc-700 transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400">
            Rules &amp; guides
          </Link>
        </div>

        <ActiveLocalPlayerLink />

        <div className="space-y-7">
          <section aria-labelledby="play-now-heading">
            <h2 id="play-now-heading" className="text-sm font-bold uppercase tracking-[0.18em] text-zinc-300">Play now</h2>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              {availableGames.map((game) => <GameCard key={game.id} game={game} />)}
            </div>
          </section>

          <section aria-labelledby="previews-heading">
            <h2 id="previews-heading" className="text-sm font-bold uppercase tracking-[0.18em] text-amber-300">Playable previews</h2>
            <p className="mt-1 text-sm text-zinc-500">Games ready for local testing while development continues.</p>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              {previewGames.map((game) => <GameCard key={game.id} game={game} />)}
            </div>
          </section>

          {plannedGames.length > 0 && <section aria-labelledby="planned-heading">
            <h2 id="planned-heading" className="text-sm font-bold uppercase tracking-[0.18em] text-zinc-500">Coming later</h2>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              {plannedGames.map((game) => <GameCard key={game.id} game={game} />)}
            </div>
          </section>}
        </div>
      </section>

      <Link
        href="/matches"
        className="mt-8 block rounded-2xl border border-dashed border-zinc-700 bg-zinc-900/30 p-5 transition hover:border-violet-500 hover:bg-violet-950/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
      >
        <span className="flex items-center justify-between gap-4">
          <span>
            <span className="block font-semibold text-zinc-200">Ongoing matches</span>
            <span className="mt-1 block text-sm text-zinc-500">
              Open online matches, invitations, and completed games.
            </span>
          </span>
          <span className="text-2xl text-violet-300" aria-hidden="true">→</span>
        </span>
      </Link>
    </main>
  );
}
