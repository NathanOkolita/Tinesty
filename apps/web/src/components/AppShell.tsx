"use client";

import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { ApiStatus } from "@/components/ApiStatus";
import { TinestyMark } from "@/components/TinestyMark";
import { resolveBackNavigation } from "@/lib/backNavigation";
import {
  PRIMARY_NAVIGATION,
  type PlatformNavigationIcon,
} from "@/lib/platformNavigation";
import { routeDocumentTitle, routeLabel } from "@/lib/routePresentation";

function NavigationIcon({
  icon,
}: {
  icon: Exclude<PlatformNavigationIcon, "games">;
}) {
  if (icon === "matches") {
    return (
      <>
        <rect x="4" y="5" width="13" height="15" rx="2" />
        <path d="M8 2h10a2 2 0 0 1 2 2v13" />
        <path d="M8 10h5M8 14h5" />
      </>
    );
  }

  if (icon === "friends") {
    return (
      <>
        <circle cx="9" cy="8" r="3" />
        <circle cx="17" cy="10" r="2.5" />
        <path d="M3.5 20a5.5 5.5 0 0 1 11 0M14 16a4.5 4.5 0 0 1 6.5 4" />
      </>
    );
  }

  if (icon === "trophy") {
    return (
      <>
        <path d="M8 4h8v4a4 4 0 0 1-8 0V4Z" />
        <path d="M8 6H4v1a4 4 0 0 0 4 4M16 6h4v1a4 4 0 0 1-4 4M12 12v5M8 21h8M9 17h6" />
      </>
    );
  }

  return (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-2.83 2.83-.06-.06a1.7 1.7 0 0 0-1.88-.34 1.7 1.7 0 0 0-1.03 1.56V21h-4v-.08A1.7 1.7 0 0 0 8.94 19.4a1.7 1.7 0 0 0-1.88.34l-.06.06-2.83-2.83.06-.06A1.7 1.7 0 0 0 4.57 15 1.7 1.7 0 0 0 3 14H3v-4h.08A1.7 1.7 0 0 0 4.6 8.94a1.7 1.7 0 0 0-.34-1.88L4.2 7l2.83-2.83.06.06A1.7 1.7 0 0 0 9 4.57 1.7 1.7 0 0 0 10 3V3h4v.08a1.7 1.7 0 0 0 1.06 1.52 1.7 1.7 0 0 0 1.88-.34L17 4.2 19.83 7l-.06.06A1.7 1.7 0 0 0 19.43 9 1.7 1.7 0 0 0 21 10h.08v4H21A1.7 1.7 0 0 0 19.4 15Z" />
    </>
  );
}

function isNavigationItemActive(pathname: string, href: string) {
  if (href === "/") {
    return pathname === "/" || pathname.startsWith("/game") || pathname.startsWith("/games");
  }
  return pathname.startsWith(href);
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const currentRouteLabel = routeLabel(pathname);

  useEffect(() => {
    document.title = routeDocumentTitle(pathname);
  }, [pathname]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== "android") return;

    let cancelled = false;
    let removeListener: (() => Promise<void>) | undefined;
    void App.addListener("backButton", ({ canGoBack }) => {
      const action = resolveBackNavigation(pathname, canGoBack);
      if (action === "history") router.back();
      else if (action === "home") router.replace("/");
      else void App.exitApp();
    }).then((handle) => {
      if (cancelled) void handle.remove();
      else removeListener = () => handle.remove();
    });

    return () => {
      cancelled = true;
      if (removeListener) void removeListener();
    };
  }, [pathname, router]);

  const navigateBack = () => {
    const action = resolveBackNavigation(pathname, window.history.length > 1);
    if (action === "history") router.back();
    else router.replace("/");
  };

  return (
    <>
      <a
        href="#main-content"
        className="fixed left-3 top-[max(0.5rem,env(safe-area-inset-top))] z-[110] -translate-y-24 rounded-lg bg-violet-600 px-4 py-2 text-sm font-bold text-white transition focus:translate-y-0 focus:outline-2 focus:outline-offset-2 focus:outline-white motion-reduce:transition-none"
      >
        Skip to content
      </a>
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {currentRouteLabel}
      </p>
      <div id="main-content" tabIndex={-1}>
        {children}
      </div>
      <nav aria-label="Main navigation" className="fixed inset-x-0 bottom-0 z-[90] border-t border-zinc-700 bg-zinc-950/95 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 text-zinc-300 backdrop-blur">
        <div className={`mx-auto grid max-w-3xl ${pathname === "/" ? "grid-cols-5" : "grid-cols-6"}`}>
          {pathname !== "/" && (
          <button
            type="button"
            aria-label="Back one screen"
            title="Back"
            onClick={navigateBack}
            className="grid min-h-16 place-items-center content-center gap-1 rounded-xl text-xs font-bold text-zinc-400 transition hover:bg-zinc-800 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
          >
            <svg
              viewBox="0 0 24 24"
              className="size-6"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m15 18-6-6 6-6" />
              <path d="M9 12h10" />
            </svg>
            <span>Back</span>
          </button>
        )}
          {PRIMARY_NAVIGATION.map((item) => {
            const active = isNavigationItemActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-label={item.label}
                title={item.label}
                aria-current={active ? "page" : undefined}
                className={`relative grid min-h-16 place-items-center content-center gap-1 rounded-xl text-[0.65rem] font-bold transition sm:text-xs ${active ? "text-violet-500" : "text-zinc-400 hover:bg-zinc-800 hover:text-white"}`}
              >
                {item.icon === "games" ? <TinestyMark compact /> : <svg
                  viewBox="0 0 24 24"
                  className="size-6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <NavigationIcon icon={item.icon} />
                </svg>}
                {item.icon === "settings" && <ApiStatus variant="dot" />}
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
