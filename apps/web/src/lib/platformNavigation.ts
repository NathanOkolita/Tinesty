export type PlatformNavigationIcon =
  | "matches"
  | "friends"
  | "trophy"
  | "settings";

export type PlatformNavigationItem = Readonly<{
  href: string;
  label: string;
  icon: PlatformNavigationIcon;
}>;

export const PLATFORM_NAVIGATION: readonly PlatformNavigationItem[] = [
  { href: "/matches", label: "Matches", icon: "matches" },
  { href: "/friends", label: "Friends", icon: "friends" },
  { href: "/leaderboard", label: "Trophies", icon: "trophy" },
  { href: "/settings", label: "Settings", icon: "settings" },
];
