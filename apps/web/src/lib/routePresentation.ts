import { getGameForPath } from "./gameRegistry.ts";

const EXACT_ROUTE_LABELS: Readonly<Record<string, string>> = {
  "/": "Game library",
  "/matches": "Matches",
  "/friends": "Friends",
  "/leaderboard": "Trophies and statistics",
  "/settings": "Settings",
  "/rules": "Rules and game guides",
  "/game/lightning": "Word Slide — Lightning",
  "/game/waterfall": "Word Slide — Waterfall",
  "/game/competition": "Word Slide",
  "/game/practice": "Word Slide",
  "/games/run-down": "Run Down",
  "/games/frustration": "Frustration",
};

export function routeLabel(pathname: string): string {
  const exact = EXACT_ROUTE_LABELS[pathname];
  if (exact) return exact;
  return getGameForPath(pathname)?.name ?? "Tinesty";
}

export function routeDocumentTitle(pathname: string): string {
  if (pathname === "/") return "Tinesty";
  const label = routeLabel(pathname);
  return label === "Tinesty" ? label : `${label} | Tinesty`;
}
