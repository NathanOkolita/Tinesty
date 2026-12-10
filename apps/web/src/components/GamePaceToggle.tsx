"use client";

export type GamePace = "casual" | "timed";

export function GamePaceToggle({ pace, onChange, timedOnly = false }: { pace: GamePace; onChange: (pace: GamePace) => void; timedOnly?: boolean }) {
  return <fieldset className="mb-3"><legend className="sr-only">Game pace</legend><div className="mx-auto grid w-full max-w-xs grid-cols-2 rounded-xl bg-zinc-950 p-1 ring-1 ring-zinc-700"><button type="button" disabled={timedOnly} onClick={() => onChange("casual")} className={`rounded-lg px-4 py-2 text-sm font-semibold ${pace === "casual" && !timedOnly ? "bg-violet-600 text-white" : "text-zinc-500"} disabled:opacity-40`}>Casual</button><button type="button" onClick={() => onChange("timed")} className={`rounded-lg px-4 py-2 text-sm font-semibold ${pace === "timed" || timedOnly ? "bg-violet-600 text-white" : "text-zinc-500"}`}>Timed</button></div>{timedOnly && <p className="mt-1 text-center text-[11px] text-zinc-500">Waterfall is always timed.</p>}</fieldset>;
}
