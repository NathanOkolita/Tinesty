export const ONLINE_PLATFORM_PATHS = {
  matches: "/v1/matches",
  careers: "/v1/careers",
  friends: "/v1/friends",
  friendInvitations: "/v1/friend-invitations",
} as const;

export type PlatformPlayerSummary = Readonly<{ playerId: string; displayName: string; avatarId: string; avatarBackground: string }>;
export type PlatformInvitationStatus = "pending" | "accepted" | "declined";
export type PlatformMatchStatus = "invited" | "active" | "complete" | "declined" | "canceled";
export type PlatformMatchParticipant = Readonly<{ player: PlatformPlayerSummary; seatIndex: number; invitationStatus: PlatformInvitationStatus }>;
export type PlatformMatchSummary = Readonly<{
  id: string;
  gameId: string;
  rulesVersion: string;
  status: PlatformMatchStatus;
  revision: number;
  currentParticipantId: string | null;
  participants: readonly PlatformMatchParticipant[];
  updatedAt: string;
}>;
export type PlatformMatchDetail = PlatformMatchSummary & Readonly<{ configuration: unknown; state: unknown }>;
export type PlatformCareerSummary = Readonly<{ playerId: string; gameId: string; revision: number; progress: unknown; updatedAt: string }>;
export type PlatformFriendSummary = Readonly<{ player: PlatformPlayerSummary; sinceAt: string }>;
export type PlatformFriendInvitationSummary = Readonly<{
  invitationId: string;
  direction: "incoming" | "outgoing";
  player: PlatformPlayerSummary;
  status: "pending";
  createdAt: string;
}>;

export type CreatePlatformMatchRequest = Readonly<{ gameId: string; rulesVersion: string; invitedPlayerIds: readonly string[]; configuration: unknown; idempotencyKey: string }>;
export type SubmitPlatformTurnRequest = Readonly<{ expectedRevision: number; idempotencyKey: string; command: unknown }>;
export type CreateFriendInvitationRequest = Readonly<{ friendCode: string; idempotencyKey: string }>;

export const platformMatchPath = (matchId: string) => `${ONLINE_PLATFORM_PATHS.matches}/${encodeURIComponent(matchId)}`;
export const platformMatchTurnPath = (matchId: string) => `${platformMatchPath(matchId)}/turns`;
export const platformMatchInvitationPath = (matchId: string) => `${platformMatchPath(matchId)}/invitation`;
export const platformMatchRematchPath = (matchId: string) => `${platformMatchPath(matchId)}/rematch`;
export const platformFriendInvitationPath = (invitationId: string) => `${ONLINE_PLATFORM_PATHS.friendInvitations}/${encodeURIComponent(invitationId)}`;

export type OnlinePlatformTransport = <T>(path: string, init: Readonly<{ method: "GET" | "POST" | "PUT"; accessToken: string; body?: unknown }>) => Promise<T>;

export function createOnlinePlatformClient(transport: OnlinePlatformTransport) {
  return {
    listMatches: (accessToken: string) => transport<readonly PlatformMatchSummary[]>(ONLINE_PLATFORM_PATHS.matches, { method: "GET", accessToken }),
    getMatch: (accessToken: string, matchId: string) => transport<PlatformMatchDetail>(platformMatchPath(matchId), { method: "GET", accessToken }),
    createMatch: (accessToken: string, request: CreatePlatformMatchRequest) => transport<PlatformMatchDetail>(ONLINE_PLATFORM_PATHS.matches, { method: "POST", accessToken, body: request }),
    decideMatchInvitation: (accessToken: string, matchId: string, decision: "accepted" | "declined") => transport<PlatformMatchDetail>(platformMatchInvitationPath(matchId), { method: "POST", accessToken, body: { decision } }),
    submitTurn: (accessToken: string, matchId: string, request: SubmitPlatformTurnRequest) => transport<PlatformMatchDetail>(platformMatchTurnPath(matchId), { method: "POST", accessToken, body: request }),
    listCareers: (accessToken: string) => transport<readonly PlatformCareerSummary[]>(ONLINE_PLATFORM_PATHS.careers, { method: "GET", accessToken }),
    listFriends: (accessToken: string) => transport<readonly PlatformFriendSummary[]>(ONLINE_PLATFORM_PATHS.friends, { method: "GET", accessToken }),
    listFriendInvitations: (accessToken: string) => transport<readonly PlatformFriendInvitationSummary[]>(ONLINE_PLATFORM_PATHS.friendInvitations, { method: "GET", accessToken }),
    inviteFriend: (accessToken: string, request: CreateFriendInvitationRequest) => transport<PlatformFriendInvitationSummary>(ONLINE_PLATFORM_PATHS.friendInvitations, { method: "POST", accessToken, body: request }),
    decideFriendInvitation: (accessToken: string, invitationId: string, decision: "accepted" | "declined") => transport<void>(platformFriendInvitationPath(invitationId), { method: "POST", accessToken, body: { decision } }),
  } as const;
}
