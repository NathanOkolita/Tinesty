export type OnlinePlatformMode = "unavailable" | "signedOut" | "signedIn";

export type OnlineAccount = Readonly<{
  playerId: string;
  displayName: string;
  avatarId: string;
  friendCode: string;
}>;

export type OnlineMatchState = "yourTurn" | "waiting" | "invitation";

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
  state: FriendConnectionState;
}>;

export type OnlinePlatformSnapshot = Readonly<{
  mode: OnlinePlatformMode;
  source: "unavailable" | "developmentMock";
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
    displayName: "Violet Otter Cedar",
    avatarId: "otter",
    friendCode: "TNSY-7K4M",
  },
  matches: [
    {
      id: "dev-match-your-turn",
      gameId: "word-slide",
      gameName: "Word Slide",
      state: "yourTurn",
      players: ["Violet Otter Cedar", "Amber Fox Maple"],
      updatedLabel: "Updated recently",
    },
    {
      id: "dev-match-waiting",
      gameId: "investment-dynasty",
      gameName: "Investment Tinesty",
      state: "waiting",
      players: ["Violet Otter Cedar", "Blue Heron Oak", "Green Bear Pine"],
      updatedLabel: "Waiting for Blue Heron Oak",
    },
    {
      id: "dev-match-invitation",
      gameId: "high-roller",
      gameName: "Busted",
      state: "invitation",
      players: ["Violet Otter Cedar", "Red Badger Birch"],
      updatedLabel: "Invitation received",
    },
  ],
  friends: [
    { id: "dev-friend-1", displayName: "Amber Fox Maple", avatarId: "fox", state: "friend" },
    { id: "dev-friend-2", displayName: "Blue Heron Oak", avatarId: "heron", state: "friend" },
    { id: "dev-friend-3", displayName: "Red Badger Birch", avatarId: "badger", state: "incoming" },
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
