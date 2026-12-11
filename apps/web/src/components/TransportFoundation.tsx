"use client";

import { useMemo, useState } from "react";
import { TinestyGameName } from "@/components/TinestyGameName";
import {
  createTransportMatchConfig,
  TRANSPORT_DENSITIES,
  TRANSPORT_DENSITY_CONFIG,
  TRANSPORT_PRESETS,
  TRANSPORT_PRESET_FEATURES,
  TRANSPORT_ROUND_CAPS,
  TRANSPORT_RULES,
  TRANSPORT_VICTORIES,
  type TransportDensity,
  type TransportPreset,
  type TransportRoundCap,
  type TransportVictory,
} from "@/games/transport/domain";

const PRESET_DESCRIPTIONS: Record<TransportPreset, string> = {
  pioneer: "Cash-first, non-hostile route building.",
  merchant: "Adds resources, trading, protection, acquisitions, and cards.",
  dynasty: "Adds advanced infrastructure and facilities to Merchant play.",
};

export function TransportFoundation() {
  const [playerCount, setPlayerCount] = useState(2);
  const [preset, setPreset] = useState<TransportPreset>("pioneer");
  const [victory, setVictory] = useState<TransportVictory>("network");
  const [density, setDensity] = useState<TransportDensity>("moderate");
  const [roundCap, setRoundCap] = useState<TransportRoundCap>(25);
  const config = useMemo(() => createTransportMatchConfig({ playerCount, preset, victory, density, roundCap }), [density, playerCount, preset, roundCap, victory]);
  const densityConfig = TRANSPORT_DENSITY_CONFIG[density];
  const features = TRANSPORT_PRESET_FEATURES[preset];

  return <main className="mx-auto min-h-dvh w-full max-w-5xl px-4 pb-16 pt-[calc(max(1rem,env(safe-area-inset-top))+5.5rem)]">
    <header className="rounded-3xl border border-cyan-700/45 bg-gradient-to-br from-cyan-950/55 via-zinc-950 to-violet-950/40 p-6 shadow-xl">
      <p className="text-xs font-bold uppercase tracking-[0.24em] text-cyan-300">Phase 1 local setup</p>
      <h1 className="mt-2 text-3xl font-black tracking-tight text-zinc-100"><TinestyGameName prefix="Transport" /></h1>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-300">Plan a 20 × 20 transportation network between towns. This screen now uses the approved setup rules instead of the retired Go/WebAssembly counter proof.</p>
    </header>

    <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(18rem,0.75fr)]">
      <section className="space-y-5 rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5">
        <fieldset><legend className="text-sm font-bold text-zinc-200">Players</legend><div className="mt-2 grid grid-cols-3 gap-2">{[2, 3, 4].map((count) => <button key={count} type="button" onClick={() => setPlayerCount(count)} aria-pressed={playerCount === count} className={`rounded-xl py-3 font-black ${playerCount === count ? "bg-cyan-600 text-white" : "bg-zinc-950 text-zinc-400 ring-1 ring-zinc-700"}`}>{count}</button>)}</div></fieldset>

        <fieldset><legend className="text-sm font-bold text-zinc-200">Complexity preset</legend><div className="mt-2 grid gap-2">{TRANSPORT_PRESETS.map((choice) => <button key={choice} type="button" onClick={() => setPreset(choice)} aria-pressed={preset === choice} className={`rounded-xl p-3 text-left ring-1 ${preset === choice ? "bg-violet-700 text-white ring-violet-400" : "bg-zinc-950 text-zinc-300 ring-zinc-700"}`}><span className="block font-black capitalize">{choice}</span><span className="mt-1 block text-xs opacity-75">{PRESET_DESCRIPTIONS[choice]}</span></button>)}</div></fieldset>

        <fieldset><legend className="text-sm font-bold text-zinc-200">Victory</legend><div className="mt-2 grid grid-cols-2 gap-2">{TRANSPORT_VICTORIES.map((choice) => <button key={choice} type="button" onClick={() => setVictory(choice)} aria-pressed={victory === choice} className={`rounded-xl px-3 py-3 font-black capitalize ${victory === choice ? "bg-emerald-700 text-white" : "bg-zinc-950 text-zinc-400 ring-1 ring-zinc-700"}`}>{choice === "network" ? "Connected towns" : "Gross wealth"}</button>)}</div></fieldset>

        <fieldset><legend className="text-sm font-bold text-zinc-200">Map density preview</legend><p className="mt-1 text-xs leading-5 text-zinc-500">Density is pinned by the eventual selected map. These values preview the approved setup while the 12 final map layouts are authored.</p><div className="mt-2 grid grid-cols-3 gap-2">{TRANSPORT_DENSITIES.map((choice) => <button key={choice} type="button" onClick={() => { setDensity(choice); setRoundCap(TRANSPORT_DENSITY_CONFIG[choice].defaultRoundCap); }} aria-pressed={density === choice} className={`rounded-xl px-2 py-3 text-xs font-black capitalize ${density === choice ? "bg-amber-500 text-zinc-950" : "bg-zinc-950 text-zinc-400 ring-1 ring-zinc-700"}`}>{choice}<span className="mt-1 block font-normal">{TRANSPORT_DENSITY_CONFIG[choice].townCount} towns</span></button>)}</div></fieldset>

        <fieldset><legend className="text-sm font-bold text-zinc-200">Maximum rounds</legend><div className="mt-2 grid grid-cols-5 gap-2">{TRANSPORT_ROUND_CAPS.map((choice) => <button key={choice} type="button" onClick={() => setRoundCap(choice)} aria-pressed={roundCap === choice} className={`rounded-lg py-2 text-xs font-black ${roundCap === choice ? "bg-cyan-700 text-white" : "bg-zinc-950 text-zinc-500 ring-1 ring-zinc-700"}`}>{choice === "unlimited" ? "∞" : choice}</button>)}</div></fieldset>
      </section>

      <aside className="h-fit rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-cyan-300">Pinned setup preview</p>
        <h2 className="mt-2 text-xl font-black capitalize text-white">{config.preset} · {config.victory}</h2>
        <dl className="mt-4 space-y-3 text-sm"><div className="flex justify-between"><dt className="text-zinc-500">Board</dt><dd className="font-bold text-white">{TRANSPORT_RULES.boardWidth} × {TRANSPORT_RULES.boardHeight}</dd></div><div className="flex justify-between"><dt className="text-zinc-500">Towns</dt><dd className="font-bold text-white">{densityConfig.townCount}</dd></div><div className="flex justify-between"><dt className="text-zinc-500">Tile bank</dt><dd className="font-bold text-white">{densityConfig.tileBankCount}</dd></div><div className="flex justify-between"><dt className="text-zinc-500">Starting cash</dt><dd className="font-bold text-white">$10,000</dd></div><div className="flex justify-between"><dt className="text-zinc-500">Starting tiles</dt><dd className="font-bold text-white">5 each</dd></div><div className="flex justify-between"><dt className="text-zinc-500">Starting order</dt><dd className="font-bold text-white">Reverse selection</dd></div></dl>
        <div className="mt-5 flex flex-wrap gap-2 text-xs">{Object.entries(features).filter(([, enabled]) => enabled).map(([feature]) => <span key={feature} className="rounded-full bg-violet-500/15 px-2.5 py-1 font-semibold capitalize text-violet-200 ring-1 ring-violet-500/30">{feature.replace(/([A-Z])/g, " $1")}</span>)}</div>
        <button type="button" disabled className="mt-6 w-full rounded-xl bg-zinc-700 px-4 py-3 font-black text-zinc-400 opacity-70">Final maps required to start</button>
        <p className="mt-3 text-xs leading-5 text-zinc-500">The config, integer-cent currency rules, map validator, deterministic selection order, and unique-village setup engine are implemented. Starting a match remains disabled until approved map names/layouts exist; no provisional map is presented as final content.</p>
        <p className="mt-3 font-mono text-[0.65rem] text-zinc-600">{config.rulesVersion}</p>
      </aside>
    </div>
  </main>;
}
