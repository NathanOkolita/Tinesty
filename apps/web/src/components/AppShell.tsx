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
  PLATFORM_NAVIGATION,
  type PlatformNavigationIcon,
} from "@/lib/platformNavigation";
import { routeDocumentTitle, routeLabel } from "@/lib/routePresentation";

function NavigationIcon({
  icon,
}: {
  icon: PlatformNavigationIcon;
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
      <nav
        className="fixed inset-x-0 top-0 z-[90] flex items-center border-b border-zinc-800 bg-zinc-950/95 px-3 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] text-zinc-300 backdrop-blur"
        aria-label="Main navigation"
      >
        <Link
          href="/"
          aria-label="Home"
          title="Home"
          aria-current={pathname === "/" ? "page" : undefined}
          className={`grid size-11 place-items-center rounded-xl transition ${pathname === "/" ? "ring-2 ring-violet-400" : "hover:ring-2 hover:ring-zinc-600"}`}
        >
          <TinestyMark compact />
        </Link>
        {pathname !== "/" && (
          <button
            type="button"
            aria-label="Back one screen"
            title="Back"
            onClick={navigateBack}
            className="ml-2 grid size-11 place-items-center rounded-xl text-zinc-300 transition hover:bg-zinc-800 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
          >
            <svg
              viewBox="0 0 24 24"
              className="size-7"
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
          </button>
        )}
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          {PLATFORM_NAVIGATION.map((item) => {
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-label={item.label}
                title={item.label}
                aria-current={active ? "page" : undefined}
                className={`relative grid size-10 place-items-center rounded-xl transition sm:size-11 ${active ? "bg-violet-600 text-white" : "text-zinc-400 hover:bg-zinc-800 hover:text-white"}`}
              >
                <svg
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
                </svg>
                {item.icon === "settings" && <ApiStatus variant="dot" />}
              </Link>
            );
          })}
        </div>
      </nav>
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {currentRouteLabel}
      </p>
      <div id="main-content" tabIndex={-1}>
        {children}
      </div>
    </>
  );
}
