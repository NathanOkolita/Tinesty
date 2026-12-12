"use client";

import { generatePlayerAnimals } from "@/lib/playerAnimals";

export function GeneratedPlayerAvatars({
  count,
  names,
  onChange,
}: {
  count: number;
  names: readonly string[];
  onChange: (names: string[]) => void;
}) {
  const visibleNames = names.slice(0, count);
  return (
    <section className="mt-5 rounded-xl bg-zinc-950/65 p-3 ring-1 ring-zinc-800" aria-label="Generated human player avatars">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-zinc-200">Human avatars</h3>
          <p className="mt-0.5 text-xs text-zinc-500">Tinesty generates a unique avatar for each person. Names cannot be typed.</p>
        </div>
        <button
          type="button"
          onClick={() => onChange(generatePlayerAnimals(names.length))}
          className="shrink-0 rounded-lg bg-zinc-800 px-3 py-2 text-xs font-bold text-zinc-200 ring-1 ring-zinc-700"
        >
          Regenerate
        </button>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {visibleNames.map((name, index) => (
          <div key={`${index}-${name}`} className="flex items-center gap-2 rounded-lg bg-zinc-900 px-3 py-2 ring-1 ring-zinc-700">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-violet-700 text-sm font-black text-white" aria-hidden="true">
              {name.slice(0, 1)}
            </span>
            <span className="min-w-0">
              <span className="block text-[10px] font-bold uppercase tracking-wide text-zinc-500">Seat {index + 1}</span>
              <span className="block truncate text-sm font-bold text-white">{name}</span>
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
