"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { OnlineRunDownMatch } from "@/components/OnlineRunDownMatch";
import { useOnlineSession } from "@/components/OnlineSessionProvider";
import { getGame, type GameId } from "@/lib/gameRegistry";
import type { OnlineRunDownView } from "@/lib/onlineRunDown";
import { createOnlinePlatformClient, type PlatformCareerSummary, type PlatformMatchDetail } from "@/lib/onlinePlatformContract";
import { createOnlinePlatformTransport, OnlineApiError } from "@/lib/onlinePlatformHttp";
import { TinestyPlayerAvatar } from "@/components/PlayerAvatar";

function MatchScreen() {
  const params = useSearchParams();
  const router = useRouter();
  const matchId = params.get("matchId") ?? "";
  const session = useOnlineSession();
  const [match, setMatch] = useState<PlatformMatchDetail | null>(null);
  const [careers, setCareers] = useState<readonly PlatformCareerSummary[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const client = useMemo(() => session.apiBase ? createOnlinePlatformClient(createOnlinePlatformTransport(session.apiBase)) : null, [session.apiBase]);
  const load = useCallback(async () => {
    if (!client || !session.accessToken || !matchId) return;
    try {
      const [detail, career] = await Promise.all([client.getMatch(session.accessToken, matchId), client.listCareers(session.accessToken)]);
      setMatch(detail);
      setCareers(career);
      setMessage("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "This match could not be loaded.");
    }
  }, [client, session.accessToken, matchId]);
  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const decide = async (decision: "accepted" | "declined") => {
    if (!client || !session.accessToken || !match) return;
    setBusy(true);
    try {
      const updated = await client.decideMatchInvitation(session.accessToken, match.id, decision);
      setMatch(updated);
      setMessage(decision === "accepted" ? "Invitation accepted." : "Invitation declined.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The invitation could not be updated.");
    } finally { setBusy(false); }
  };
  const submit = async (command: unknown) => {
    if (!client || !session.accessToken || !match) return;
    setBusy(true);
    try {
      const updated = await client.submitTurn(session.accessToken, match.id, { expectedRevision: match.revision, idempotencyKey: crypto.randomUUID(), command });
      setMatch(updated);
      setMessage("");
    } catch (error) {
      if (error instanceof OnlineApiError && error.status === 409) {
        await load();
        setMessage("The match changed on another device. The latest turn is now shown.");
      } else {
        setMessage(error instanceof Error ? error.message : "The move could not be submitted.");
      }
    } finally { setBusy(false); }
  };
  const rematch = async () => {
    if (!client || !session.accessToken || !session.account || !match) return;
    setBusy(true);
    try {
      const created = await client.createMatch(session.accessToken, { gameId: match.gameId, rulesVersion: match.rulesVersion, invitedPlayerIds: match.participants.filter(({ player }) => player.playerId !== session.account!.playerId).map(({ player }) => player.playerId), configuration: match.configuration, idempotencyKey: crypto.randomUUID() });
      router.replace(`/matches/play?matchId=${encodeURIComponent(created.id)}`);
      setMatch(created);
      setMessage("Rematch invitations sent.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The rematch could not be created.");
    } finally { setBusy(false); }
  };

  if (!matchId) return <p className="rounded-xl bg-rose-950/50 p-4 text-rose-200">No match was selected.</p>;
  if (session.mode !== "signedIn") return <p className="rounded-xl bg-amber-950/50 p-4 text-amber-200">Sign in from Settings to open an online match.</p>;
  if (!match) return <p className="rounded-xl bg-zinc-900 p-4 text-zinc-400">{message || "Loading match…"}</p>;
  const game = getGame(match.gameId as GameId);
  const own = match.participants.find(({ player }) => player.playerId === session.account?.playerId);
  const winnerId = match.gameId === "run-down" ? (match.state as OnlineRunDownView).winnerPlayerId : undefined;
  const winner = match.participants.find(({ player }) => player.playerId === winnerId)?.player;
  const career = careers.find(({ gameId }) => gameId === match.gameId);

  return <>
    <header className="mb-5"><p className="text-xs font-bold uppercase tracking-[0.2em] text-violet-300">Online match</p><h1 className="mt-1 text-2xl font-black text-white">{game?.name ?? match.gameId}</h1><p className="mt-1 text-sm text-zinc-500">Revision {match.revision} · {match.status}</p></header>
    {message && <p role="status" className="mb-4 rounded-xl bg-amber-950/50 p-3 text-sm text-amber-200 ring-1 ring-amber-800">{message}</p>}
    {own?.invitationStatus === "pending" && <section className="rounded-2xl bg-zinc-900 p-5 ring-1 ring-violet-700"><h2 className="font-black text-white">Match invitation</h2><div className="mt-3 flex flex-wrap gap-3">{match.participants.map(({ player }) => <span key={player.playerId} className="flex items-center gap-2 rounded-xl bg-zinc-950 px-3 py-2 text-sm font-bold text-zinc-200"><TinestyPlayerAvatar playerName={player.displayName} avatarId={player.avatarId} avatarBackground={player.avatarBackground} className="size-9 rounded-full" />{player.displayName}</span>)}</div><div className="mt-4 grid grid-cols-2 gap-2"><button type="button" disabled={busy} onClick={() => void decide("declined")} className="rounded-xl bg-zinc-800 px-4 py-3 font-bold text-zinc-200">Decline</button><button type="button" disabled={busy} onClick={() => void decide("accepted")} className="rounded-xl bg-violet-600 px-4 py-3 font-bold text-white">Accept</button></div></section>}
    {match.status === "invited" && own?.invitationStatus !== "pending" && <p className="rounded-xl bg-zinc-900 p-4 text-zinc-300">Waiting for invited players to accept.</p>}
    {match.status === "active" && match.gameId === "run-down" && session.account && <OnlineRunDownMatch view={match.state as OnlineRunDownView} playerId={session.account.playerId} profiles={match.participants.map(({ player }) => player)} busy={busy} onCommand={submit} />}
    {match.status === "active" && match.gameId !== "run-down" && <p className="rounded-xl bg-amber-950/40 p-4 text-amber-200">This game uses the shared Tinesty lobby, but its server-authoritative rules adapter is not enabled yet. Its local game remains available.</p>}
    {match.status === "complete" && <section className="rounded-2xl bg-emerald-950/30 p-5 ring-1 ring-emerald-700"><p className="text-xs font-bold uppercase tracking-widest text-emerald-300">Game complete</p><div className="mt-3 flex items-center gap-3">{winner && <TinestyPlayerAvatar playerName={winner.displayName} avatarId={winner.avatarId} avatarBackground={winner.avatarBackground} className="size-14 rounded-full" />}<h2 className="text-2xl font-black text-white">{winner ? `${winner.displayName} won!` : "Thanks for playing!"}</h2></div>{career && <p className="mt-3 text-sm text-emerald-100">Your online career: {String((career.progress as { wins?: number }).wins ?? 0)} wins · {String((career.progress as { gamesCompleted?: number }).gamesCompleted ?? 0)} completed</p>}<button type="button" disabled={busy} onClick={() => void rematch()} className="mt-5 w-full rounded-xl bg-violet-600 px-4 py-3 font-black text-white">Invite everyone to a rematch</button></section>}
  </>;
}

export default function OnlineMatchPage() {
  return <main className="mx-auto min-h-dvh w-full max-w-3xl px-4 pb-[var(--tinesty-navigation-offset)] pt-[max(1rem,env(safe-area-inset-top))]"><Link href="/matches" className="mb-4 inline-flex text-sm font-bold text-violet-300">← Matches</Link><Suspense fallback={<p className="text-zinc-500">Loading match…</p>}><MatchScreen /></Suspense></main>;
}
