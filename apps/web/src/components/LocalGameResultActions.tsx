"use client";

export function LocalGameResultActions({ onRematch, onChangeSetup }: { onRematch: () => void; onChangeSetup: () => void }) {
  return <>
    <button type="button" onClick={onRematch} className="w-full rounded-xl bg-violet-600 px-4 py-3 font-black text-white transition hover:bg-violet-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-300">Play again · same setup</button>
    <button type="button" onClick={onChangeSetup} className="w-full rounded-xl bg-zinc-900 px-4 py-3 font-bold text-zinc-300 ring-1 ring-zinc-700 transition hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-300">Change setup</button>
  </>;
}
