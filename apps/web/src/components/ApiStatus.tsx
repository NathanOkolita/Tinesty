"use client";

import { useCallback, useEffect, useState } from "react";
import { LOCAL_STORAGE_KEYS } from "@/lib/storageCompatibility";

type Health = { ok: boolean; status?: string };
const apiBase = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");

function visitorHeader(): HeadersInit {
  const key = LOCAL_STORAGE_KEYS.visitorId;
  let visitor = localStorage.getItem(key);
  if (!visitor) {
    visitor = crypto.randomUUID();
    localStorage.setItem(key, visitor);
  }
  return { "X-Word-Slide-Visitor": visitor };
}

export function useApiHealth() {
  const [health, setHealth] = useState<Health | null>(
    apiBase ? null : { ok: false, status: "not configured" },
  );

  const check = useCallback(() => {
    if (!apiBase) return;
    fetch(`${apiBase}/health`, { headers: visitorHeader() })
      .then((r) => r.ok ? r.json() : Promise.resolve({ ok: false, status: `HTTP ${r.status}` }))
      .then((d) => setHealth(d))
      .catch(() => setHealth({ ok: false, status: "unreachable" }));
  }, []);

  useEffect(() => {
    if (!apiBase) return;
    check();
    const timer = window.setInterval(check, 30_000);
    window.addEventListener("online", check);
    window.addEventListener("offline", check);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("online", check);
      window.removeEventListener("offline", check);
    };
  }, [check]);
  return health;
}

export function ApiStatus({ variant = "label" }: { variant?: "label" | "dot" | "message" }) {
  const health = useApiHealth();

  if (variant === "dot") {
    const label = health === null ? "Checking server connection" : health.ok ? "Server connected" : "Server disconnected";
    return <span role="status" aria-label={label} title={label} className={`absolute right-0.5 top-0.5 size-3 rounded-full border-2 border-zinc-950 shadow ${health === null ? "bg-zinc-400" : health.ok ? "bg-emerald-400" : "bg-red-500"}`} />;
  }

  if (variant === "message") {
    if (health === null) return <p className="text-sm text-zinc-400">Checking the server connection…</p>;
    return health.ok
      ? <p className="text-sm leading-6 text-emerald-300"><strong className="block text-emerald-400">Server connected</strong>Online boards, posting, friends, and leaderboards are available.</p>
      : <p className="text-sm leading-6 text-red-300"><strong className="block text-red-400">Server disconnected</strong>You can still play locally, but online boards, posting, friends, and leaderboards are temporarily unavailable.</p>;
  }

  if (health === null) {
    return <span className="text-zinc-500">Connecting…</span>;
  }

  return (
    <span
      className={
        health.ok
          ? "text-emerald-400 font-medium"
          : "text-amber-400 font-medium"
      }
    >
      {health.ok ? "Connected" : "Disconnected"}
    </span>
  );
}
