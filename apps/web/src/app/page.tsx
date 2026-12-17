import Link from "next/link";
import { ApprovedGameLibraryArtwork } from "@/components/ApprovedGameLibraryArtwork";
import { GameLibraryOverview } from "@/components/GameLibraryOverview";
import { APPROVED_GAME_LIBRARY } from "@/lib/gameLibraryDesign";
import { GAME_REGISTRY, type GameRegistryEntry } from "@/lib/gameRegistry";

function GameCard({ game }: { game: GameRegistryEntry }) {
  return <article className="relative min-h-60 rounded-3xl border border-zinc-700 bg-zinc-900/70 transition hover:border-violet-500">
    <Link href={game.route.href!} aria-label={`Play ${game.name}`} className="flex min-h-60 flex-col items-center justify-center rounded-3xl px-3 py-4 text-center transition active:scale-[.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400">
      <ApprovedGameLibraryArtwork gameId={game.id} className="size-32 max-w-full" />
      <span className="mt-1 text-lg font-black leading-tight text-white">{game.name}</span>
      <span className="mt-3 text-sm font-medium text-zinc-400">Tap to play</span>
    </Link>
    <Link href={`/rules#${game.id}`} aria-label={`Rules and information for ${game.name}`} className="absolute right-3 top-3 z-10 grid size-8 place-items-center rounded-full border-2 border-zinc-500 bg-zinc-950/90 text-sm font-black text-zinc-200 shadow-lg transition hover:border-violet-300 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400">?</Link>
  </article>;
}

export default function Home() {
  const games = APPROVED_GAME_LIBRARY.map(({ id }) => GAME_REGISTRY.find((game) => game.id === id)!);
  return (
    <main className="mx-auto min-h-dvh w-full max-w-3xl px-7 pb-[calc(7.5rem+env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]">
      <section aria-label="Games">
        <div className="grid grid-cols-2 gap-4 sm:gap-5">{games.map((game) => <GameCard key={game.id} game={game} />)}</div>
      </section>
      <div className="mt-6"><GameLibraryOverview /></div>
    </main>
  );
}
