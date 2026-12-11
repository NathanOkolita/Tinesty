"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ApiStatus } from "@/components/ApiStatus";
import { TinestyMark } from "@/components/TinestyMark";

const NAV_ITEMS = [
  { href: "/leaderboard", label: "Leaderboard", icon: "medal" },
  { href: "/settings", label: "Settings", icon: "settings" },
] as const;

function NavigationIcon({
  icon,
}: {
  icon: (typeof NAV_ITEMS)[number]["icon"];
}) {
  if (icon === "medal") {
    return (
      <>
        <path d="m8 3 4 7 4-7" />
        <circle cx="12" cy="15" r="5" />
        <path d="m9.5 19.3-1 2.7 3.5-1 3.5 1-1-2.7" />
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

  return (
    <>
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
            onClick={() =>
              window.history.length > 1 ? router.back() : router.push("/")
            }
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
        <div className="ml-auto flex items-center gap-3">
          {NAV_ITEMS.map((item) => {
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-label={item.label}
                title={item.label}
                aria-current={active ? "page" : undefined}
                className={`relative grid size-11 place-items-center rounded-xl transition ${active ? "bg-violet-600 text-white" : "text-zinc-400 hover:bg-zinc-800 hover:text-white"}`}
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
      {children}
    </>
  );
}

