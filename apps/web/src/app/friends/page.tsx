"use client";

import { currentOnlinePlatformSnapshot } from "@/lib/onlinePlatform";

export default function FriendsPage() {
  const platform = currentOnlinePlatformSnapshot();
  const connected = platform.mode === "signedIn";
  const friends = platform.friends.filter(({ state }) => state === "friend");
  const incoming = platform.friends.filter(({ state }) => state === "incoming");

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

      {platform.source === "developmentMock" && (
        <p className="mt-5 rounded-xl border border-sky-700/50 bg-sky-950/30 p-3 text-sm text-sky-200">
          Development mock data — no account or server request is involved.
        </p>
      )}

      {!connected ? (
        <section className="mt-6 rounded-2xl border border-amber-700/40 bg-amber-950/20 p-5">
          <h2 className="font-semibold text-amber-100">Sign in to connect</h2>
          <p className="mt-1 text-sm leading-6 text-amber-200/75">
            Apple and Google sign-in will connect an account without Tinesty
            handling a password. Provider email, name, and profile photos will
            not be stored by Tinesty.
          </p>
          <button
            type="button"
            disabled
            className="mt-4 rounded-xl bg-zinc-800 px-4 py-3 text-sm font-semibold text-zinc-500"
          >
            Sign-in setup is coming next
          </button>
        </section>
      ) : (
        <section className="mt-6 rounded-2xl border border-violet-700/40 bg-violet-950/20 p-5">
          <p className="text-sm text-violet-200">Signed in as</p>
          <h2 className="mt-1 text-lg font-semibold text-white">{platform.account?.displayName}</h2>
          <p className="mt-3 text-xs font-bold uppercase tracking-[0.18em] text-zinc-500">Friend code</p>
          <p className="mt-1 font-mono text-xl tracking-[0.16em] text-violet-200">
            {platform.account?.friendCode}
          </p>
        </section>
      )}

      <section className="mt-5 rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5">
        <h2 className="font-semibold text-zinc-200">Your friends</h2>
        <p className="mt-1 text-sm leading-6 text-zinc-500">
          Connections use private friend codes, QR codes, or invitation links.
          Tinesty will not provide public player search, contact upload, chat,
          presence, or location sharing.
        </p>
        {friends.length ? (
          <ul className="mt-4 space-y-2">
            {friends.map((friend) => (
              <li key={friend.id} className="rounded-xl bg-zinc-950/70 px-4 py-3 text-sm font-semibold text-zinc-200 ring-1 ring-zinc-800">
                {friend.displayName}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm font-medium text-zinc-600">No friends yet</p>
        )}
      </section>

      {incoming.length > 0 && (
        <section className="mt-5 rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5">
          <h2 className="font-semibold text-zinc-200">Friend requests</h2>
          <ul className="mt-3 space-y-2">
            {incoming.map((friend) => (
              <li key={friend.id} className="rounded-xl bg-zinc-950/70 px-4 py-3 text-sm text-zinc-300 ring-1 ring-zinc-800">
                {friend.displayName}
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
