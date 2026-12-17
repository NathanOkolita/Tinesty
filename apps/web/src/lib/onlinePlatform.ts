export type OnlinePlatformMode = "unavailable" | "signedOut" | "signedIn";

export type OnlineAccount = Readonly<{
  playerId: string;
  displayName: string;
  avatarId: string;
  avatarBackground: string;
  friendCode: string;
}>;

export type OnlineMatchState = "yourTurn" | "waiting" | "invitation" | "complete";

export type OnlineMatchSummary = Readonly<{
  id: string;
  gameId: string;
  gameName: string;
  state: OnlineMatchState;
  players: readonly string[];
  updatedLabel: string;
}>;

export type FriendConnectionState = "friend" | "incoming" | "outgoing";

export type OnlineFriendSummary = Readonly<{
  id: string;
  displayName: string;
  avatarId: string;
  avatarBackground: string;
  state: FriendConnectionState;
}>;

export type OnlinePlatformSnapshot = Readonly<{
  mode: OnlinePlatformMode;
  source: "unavailable" | "developmentMock" | "api";
  account: OnlineAccount | null;
  matches: readonly OnlineMatchSummary[];
  friends: readonly OnlineFriendSummary[];
}>;

export type OnlinePlatformEnvironment = Readonly<{
  nodeEnv?: string;
  mockEnabled?: string;
}>;

export const UNAVAILABLE_ONLINE_PLATFORM: OnlinePlatformSnapshot = {
  mode: "unavailable",
  source: "unavailable",
  account: null,
  matches: [],
  friends: [],
};

const DEVELOPMENT_ONLINE_PLATFORM: OnlinePlatformSnapshot = {
  mode: "signedIn",
  source: "developmentMock",
  account: {
    playerId: "dev-player-1",
    displayName: "Oliver Twist",
    avatarId: "victorian_male_01",
    avatarBackground: "violet",
    friendCode: "TNSY-7K4M",
  },
  matches: [
    {
      id: "dev-match-your-turn",
      gameId: "word-slide",
      gameName: "Word Slide",
      state: "yourTurn",
      players: ["Oliver Twist", "Pip"],
      updatedLabel: "Updated recently",
    },
    {
      id: "dev-match-waiting",
      gameId: "investment-dynasty",
      gameName: "Investment Tinesty",
      state: "waiting",
      players: ["Oliver Twist", "David Copperfield", "Estella Havisham"],
      updatedLabel: "Waiting for David Copperfield",
    },
    {
      id: "dev-match-invitation",
      gameId: "high-roller",
      gameName: "Busted",
      state: "invitation",
      players: ["Oliver Twist", "Nancy"],
      updatedLabel: "Invitation received",
    },
  ],
  friends: [
    { id: "dev-friend-1", displayName: "Pip", avatarId: "victorian_male_02", avatarBackground: "teal", state: "friend" },
    { id: "dev-friend-2", displayName: "David Copperfield", avatarId: "victorian_male_03", avatarBackground: "blue", state: "friend" },
    { id: "dev-friend-3", displayName: "Nancy", avatarId: "victorian_female_01", avatarBackground: "rose", state: "incoming" },
  ],
};

export function resolveOnlinePlatformSnapshot(
  environment: OnlinePlatformEnvironment,
): OnlinePlatformSnapshot {
  if (environment.nodeEnv !== "production" && environment.mockEnabled === "1") {
    return DEVELOPMENT_ONLINE_PLATFORM;
  }
  return UNAVAILABLE_ONLINE_PLATFORM;
}

export function currentOnlinePlatformSnapshot(): OnlinePlatformSnapshot {
  return resolveOnlinePlatformSnapshot({
    nodeEnv: process.env.NODE_ENV,
    mockEnabled: process.env.NEXT_PUBLIC_TINESTY_ONLINE_MOCK,
  });
}
