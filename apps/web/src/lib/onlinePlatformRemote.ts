"use client";

import { useEffect, useState } from "react";
import { useOnlineSession } from "@/components/OnlineSessionProvider";
import { getGame, type GameId } from "./gameRegistry.ts";
import { currentOnlinePlatformSnapshot, type OnlineMatchState, type OnlinePlatformSnapshot } from "./onlinePlatform.ts";
import { createOnlinePlatformClient, type PlatformMatchSummary } from "./onlinePlatformContract.ts";
import { createOnlinePlatformTransport } from "./onlinePlatformHttp.ts";

function matchState(match: PlatformMatchSummary, playerId: string): OnlineMatchState {
  if (match.status === "complete") return "complete";
  const ownParticipant = match.participants.find(({ player }) => player.playerId === playerId);
  if (ownParticipant?.invitationStatus === "pending") return "invitation";
  return match.currentParticipantId === playerId ? "yourTurn" : "waiting";
}

export function useOnlinePlatformSnapshot(refreshKey = 0) {
  const session = useOnlineSession();
  const [snapshot, setSnapshot] = useState<OnlinePlatformSnapshot>(() => currentOnlinePlatformSnapshot());
  useEffect(() => {
    let cancelled = false;
    if (!session.apiBase || !session.accessToken || !session.account) {
      return () => { cancelled = true; };
    }
    const client = createOnlinePlatformClient(createOnlinePlatformTransport(session.apiBase));
    void Promise.all([
      client.listMatches(session.accessToken),
      client.listFriends(session.accessToken),
      client.listFriendInvitations(session.accessToken),
    ]).then(([matches, friends, invitations]) => {
      if (cancelled || !session.account) return;
      setSnapshot({
        mode: "signedIn",
        source: "api",
        account: session.account,
        matches: matches.map((match) => ({
          id: match.id,
          gameId: match.gameId,
          gameName: getGame(match.gameId as GameId)?.name ?? match.gameId,
          state: matchState(match, session.account!.playerId),
          players: match.participants.map(({ player }) => player.displayName),
          updatedLabel: match.status === "complete" ? "Game complete" : `Updated ${new Date(match.updatedAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}`,
        })),
        friends: [
          ...friends.map(({ player }) => ({ id: player.playerId, displayName: player.displayName, avatarId: player.avatarId, avatarBackground: player.avatarBackground, state: "friend" as const })),
          ...invitations.map(({ invitationId, player, direction }) => ({ id: invitationId, displayName: player.displayName, avatarId: player.avatarId, avatarBackground: player.avatarBackground, state: direction as "incoming" | "outgoing" })),
        ],
      });
    }).catch(() => {
      // Credential recovery belongs to the session provider; offline play remains available.
    });
    return () => { cancelled = true; };
  }, [session.apiBase, session.accessToken, session.account, session.mode, refreshKey]);
  if ((!session.apiBase || !session.accessToken || !session.account) && snapshot.source !== "developmentMock") {
    return { mode: session.mode, source: "unavailable", account: session.account, matches: [], friends: [] };
  }
  return snapshot;
}
