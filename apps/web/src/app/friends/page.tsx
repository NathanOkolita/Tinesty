export default function FriendsPage() {
  return (
    <main className="mx-auto min-h-dvh w-full max-w-3xl px-4 pb-24 pt-[calc(max(0.5rem,env(safe-area-inset-top))+4.75rem)]">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.24em] text-emerald-300">
          Private connections
        </p>
        <h1 className="mt-1 text-2xl font-semibold text-white">Friends</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-400">
          Invite people you know, start private matches, and compare friends-only
          accomplishments.
        </p>
      </header>

      <section className="mt-6 rounded-2xl border border-amber-700/40 bg-amber-950/20 p-5">
        <h2 className="font-semibold text-amber-100">Sign in to connect</h2>
        <p className="mt-1 text-sm leading-6 text-amber-200/75">
          Apple and Google sign-in will connect an account without Tinesty
          handling a password. Provider email, name, and profile photos will not
          be stored by Tinesty.
        </p>
        <button
          type="button"
          disabled
          className="mt-4 rounded-xl bg-zinc-800 px-4 py-3 text-sm font-semibold text-zinc-500"
        >
          Sign-in setup is coming next
        </button>
      </section>

      <section className="mt-5 rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5">
        <h2 className="font-semibold text-zinc-200">Your friends</h2>
        <p className="mt-1 text-sm leading-6 text-zinc-500">
          Friends will be added by a private eight-character friend code, QR
          code, or invitation link. There will be no public player search,
          contact upload, chat, presence, or location sharing.
        </p>
        <p className="mt-4 text-sm font-medium text-zinc-600">No friends yet</p>
      </section>
    </main>
  );
}
