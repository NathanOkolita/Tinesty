"use client";

import { useEffect, useState } from "react";
import { TinestyGameName } from "@/components/TinestyGameName";
import {
  loadTransportEngine,
  type TransportEngine,
  type TransportState,
} from "@/games/transport/engineClient";

export function TransportFoundation() {
  const [engine, setEngine] = useState<TransportEngine | null>(null);
  const [state, setState] = useState<TransportState | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    loadTransportEngine()
      .then((loaded) => {
        if (!active) return;
        setEngine(loaded);
        setState(loaded.create(20_261_208));
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Unable to start Transport engine");
      });
    return () => {
      active = false;
    };
  }, []);

  function advanceProof() {
    if (!engine || !state) return;
    try {
      setState(engine.advance(state, `poc-${state.revision + 1}`, 1));
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Transport engine rejected the command");
    }
  }

  return (
    <main className="mx-auto min-h-dvh w-full max-w-5xl px-4 pb-12 pt-[calc(max(1rem,env(safe-area-inset-top))+5.5rem)]">
      <header className="rounded-3xl border border-cyan-700/45 bg-gradient-to-br from-cyan-950/55 via-zinc-950 to-violet-950/40 p-6 shadow-xl">
        <p className="text-xs font-bold uppercase tracking-[0.24em] text-cyan-300">Engine foundation</p>
        <h1 className="mt-2 text-3xl font-black tracking-tight text-zinc-100">
          <TinestyGameName prefix="Transport" />
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-300">
          Build road, rail, and shipping networks between towns. The shared deterministic engine is now being established before gameplay is added.
        </p>
      </header>

      <section className="mt-5 rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-bold text-zinc-100">Go + WebAssembly proof</h2>
            <p className="mt-1 text-sm leading-5 text-zinc-400">
              This transition runs through the same Go package intended for future server-authoritative matches.
            </p>
          </div>
          <span className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${error ? "bg-rose-500/15 text-rose-300" : state ? "bg-emerald-500/15 text-emerald-300" : "bg-amber-500/15 text-amber-300"}`}>
            {error ? "Error" : state ? "Ready" : "Loading"}
          </span>
        </div>

        {error && <p className="mt-4 rounded-xl bg-rose-950/60 p-3 text-sm text-rose-200 ring-1 ring-rose-700">{error}</p>}

        {state && (
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-zinc-950 p-4 ring-1 ring-zinc-800">
              <p className="text-xs font-bold uppercase tracking-wide text-zinc-500">Rules</p>
              <p className="mt-1 font-mono text-sm text-cyan-300">{state.rulesVersion}</p>
            </div>
            <div className="rounded-xl bg-zinc-950 p-4 ring-1 ring-zinc-800">
              <p className="text-xs font-bold uppercase tracking-wide text-zinc-500">Revision</p>
              <p className="mt-1 text-2xl font-black text-white">{state.revision}</p>
            </div>
            <div className="rounded-xl bg-zinc-950 p-4 ring-1 ring-zinc-800">
              <p className="text-xs font-bold uppercase tracking-wide text-zinc-500">Deterministic total</p>
              <p className="mt-1 text-2xl font-black text-white">{state.total}</p>
            </div>
          </div>
        )}

        <button
          type="button"
          disabled={!engine || !state}
          onClick={advanceProof}
          className="mt-5 w-full rounded-xl bg-cyan-600 px-4 py-3 font-black text-white transition hover:bg-cyan-500 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Run deterministic transition
        </button>
        <p className="mt-3 text-xs leading-5 text-zinc-500">
          This is an architecture milestone, not playable Transport gameplay. Maps, routes, economy, cards, and scoring will be added only through reviewed engine milestones.
        </p>
      </section>
    </main>
  );
}
