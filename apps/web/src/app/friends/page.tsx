"use client";

import { useState } from "react";
import { useOnlineSession } from "@/components/OnlineSessionProvider";
import { createOnlinePlatformClient } from "@/lib/onlinePlatformContract";
import { createOnlinePlatformTransport } from "@/lib/onlinePlatformHttp";
import { useOnlinePlatformSnapshot } from "@/lib/onlinePlatformRemote";
import { TinestyPlayerAvatar } from "@/components/PlayerAvatar";

export default function FriendsPage() {
  const session = useOnlineSession();
  const [refreshKey, setRefreshKey] = useState(0);
  const [friendCode, setFriendCode] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const platform = useOnlinePlatformSnapshot(refreshKey);
  const connected = platform.mode === "signedIn";
  const friends = platform.friends.filter(({ state }) => state === "friend");
  const incoming = platform.friends.filter(({ state }) => state === "incoming");
  const outgoing = platform.friends.filter(({ state }) => state === "outgoing");
  const client = session.apiBase ? createOnlinePlatformClient(createOnlinePlatformTransport(session.apiBase)) : null;
  const invite = async () => {
    if (!client || !session.accessToken) return;
    setBusy(true); setMessage("");
    try {
      await client.inviteFriend(session.accessToken, { friendCode: friendCode.trim().toUpperCase(), idempotencyKey: crypto.randomUUID() });
      setFriendCode(""); setMessage("Friend request sent."); setRefreshKey((value) => value + 1);
    } catch (error) { setMessage(error instanceof Error ? error.message : "The request could not be sent."); }
    finally { setBusy(false); }
  };
  const decide = async (invitationId: string, decision: "accepted" | "declined") => {
    if (!client || !session.accessToken) return;
    setBusy(true); setMessage("");
    try {
      await client.decideFriendInvitation(session.accessToken, invitationId, decision);
      setMessage(decision === "accepted" ? "Friend added." : "Request declined."); setRefreshKey((value) => value + 1);
    } catch (error) { setMessage(error instanceof Error ? error.message : "The request could not be updated."); }
    finally { setBusy(false); }
  };

  return (
    <main className="mx-auto min-h-dvh w-full max-w-3xl px-4 pb-[var(--tinesty-navigation-offset)] pt-[max(1rem,env(safe-area-inset-top))]">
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
        </section>
      ) : (
        <section className="mt-6 rounded-2xl border border-violet-700/40 bg-violet-950/20 p-5">
          <div className="flex items-center gap-3"><TinestyPlayerAvatar playerName={platform.account?.displayName ?? "Player"} avatarId={platform.account?.avatarId} avatarBackground={platform.account?.avatarBackground} className="size-12 rounded-full" /><span><p className="text-sm text-violet-200">Signed in as</p><h2 className="text-lg font-semibold text-white">{platform.account?.displayName}</h2></span></div>
          <p className="mt-3 text-xs font-bold uppercase tracking-[0.18em] text-zinc-500">Friend code</p>
          <p className="mt-1 font-mono text-xl tracking-[0.16em] text-violet-200">
            {platform.account?.friendCode}
          </p>
        </section>
      )}

      {connected && (
        <>
          <section className="mt-5 rounded-2xl border border-violet-700/40 bg-violet-950/20 p-5">
            <h2 className="font-semibold text-white">Add by friend code</h2>
            <div className="mt-3 flex gap-2"><input value={friendCode} onChange={(event) => setFriendCode(event.target.value)} placeholder="ABCD-1234" maxLength={9} autoCapitalize="characters" className="min-w-0 flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono uppercase text-white" /><button type="button" disabled={busy || !/^[A-Za-z0-9]{4}-[A-Za-z0-9]{4}$/.test(friendCode)} onClick={() => void invite()} className="rounded-xl bg-violet-600 px-4 py-2 font-bold text-white disabled:opacity-40">Send</button></div>
            {message && <p role="status" className="mt-3 text-sm text-violet-200">{message}</p>}
          </section>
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
                  <li key={friend.id} className="flex items-center gap-3 rounded-xl bg-zinc-950/70 px-4 py-3 text-sm font-semibold text-zinc-200 ring-1 ring-zinc-800">
                    <TinestyPlayerAvatar playerName={friend.displayName} avatarId={friend.avatarId} avatarBackground={friend.avatarBackground} className="size-10 rounded-full" />{friend.displayName}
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
                    <span className="flex items-center gap-3 font-semibold"><TinestyPlayerAvatar playerName={friend.displayName} avatarId={friend.avatarId} avatarBackground={friend.avatarBackground} className="size-10 rounded-full" />{friend.displayName}</span><div className="mt-2 grid grid-cols-2 gap-2"><button type="button" disabled={busy} onClick={() => void decide(friend.id, "declined")} className="rounded-lg bg-zinc-800 px-3 py-2 text-xs font-bold">Decline</button><button type="button" disabled={busy} onClick={() => void decide(friend.id, "accepted")} className="rounded-lg bg-violet-600 px-3 py-2 text-xs font-bold text-white">Accept</button></div>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {outgoing.length > 0 && <section className="mt-5 rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5"><h2 className="font-semibold text-zinc-200">Sent requests</h2><ul className="mt-3 space-y-2">{outgoing.map((friend) => <li key={friend.id} className="flex items-center gap-3 rounded-xl bg-zinc-950/70 px-4 py-3 text-sm text-zinc-400 ring-1 ring-zinc-800"><TinestyPlayerAvatar playerName={friend.displayName} avatarId={friend.avatarId} avatarBackground={friend.avatarBackground} className="size-10 rounded-full" />Waiting for {friend.displayName}</li>)}</ul></section>}
        </>
      )}
    </main>
  );
}
