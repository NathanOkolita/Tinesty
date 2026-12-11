import Link from "next/link";

const MATCH_SECTIONS = [
  {
    title: "Your turn",
    description: "Matches waiting for your move will be shown first.",
  },
  {
    title: "Waiting for friends",
    description: "Matches where another player has the turn will appear here.",
  },
  {
    title: "Invitations",
    description: "Private game invitations can be accepted or declined here.",
  },
] as const;

export default function MatchesPage() {
  return (
    <main className="mx-auto min-h-dvh w-full max-w-3xl px-4 pb-24 pt-[calc(max(0.5rem,env(safe-area-inset-top))+4.75rem)]">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.24em] text-violet-300">
          Online play
        </p>
        <h1 className="mt-1 text-2xl font-semibold text-white">Matches</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-400">
          Keep multiple turn-based games moving at your own pace. Offline games
          remain available from the game library.
        </p>
      </header>

      <section className="mt-6 rounded-2xl border border-amber-700/40 bg-amber-950/20 p-5">
        <h2 className="font-semibold text-amber-100">Online account required</h2>
        <p className="mt-1 text-sm leading-6 text-amber-200/75">
          Account sign-in is not connected in this local foundation build, so no
          online match data is being requested or stored yet.
        </p>
      </section>

      <div className="mt-5 grid gap-3">
        {MATCH_SECTIONS.map((section) => (
          <section
            key={section.title}
            className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5"
          >
            <h2 className="font-semibold text-zinc-200">{section.title}</h2>
            <p className="mt-1 text-sm text-zinc-500">{section.description}</p>
            <p className="mt-4 text-sm font-medium text-zinc-600">No matches</p>
          </section>
        ))}
      </div>

      <Link
        href="/"
        className="mt-6 inline-flex rounded-xl bg-violet-600 px-4 py-3 font-semibold text-white transition hover:bg-violet-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
      >
        Choose a local game
      </Link>
    </main>
  );
}
