export type BackNavigationAction = "history" | "home" | "exit";

/**
 * Keeps native Back deterministic without letting a deep-linked game screen
 * close the app. Exiting remains the Android convention only from Home.
 */
export function resolveBackNavigation(
  pathname: string,
  canGoBack: boolean,
): BackNavigationAction {
  if (pathname === "/") return "exit";
  return canGoBack ? "history" : "home";
}
