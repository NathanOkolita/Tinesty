"use client";

import {
  changeGeneratedPlayerName,
  changePlayerAvatar,
  generatePlayerNames,
  PLAYER_ANIMAL_AVATARS,
  PLAYER_ANIMAL_NAMES,
  playerIdentityFromName,
  type PlayerAnimalName,
} from "@/lib/playerAnimals";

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
          <h3 className="text-sm font-bold text-zinc-200">Human players</h3>
          <p className="mt-0.5 text-xs text-zinc-500">Each player gets a safe adjective + animal name. Choose the animal avatar or generate another name.</p>
        </div>
        <button
          type="button"
          onClick={() => onChange(generatePlayerNames(names.length))}
          className="shrink-0 rounded-lg bg-zinc-800 px-3 py-2 text-xs font-bold text-zinc-200 ring-1 ring-zinc-700"
        >
          Regenerate
        </button>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {visibleNames.map((name, index) => {
          const identity = playerIdentityFromName(name);
          const usedAvatars = new Set(visibleNames
            .filter((_, otherIndex) => otherIndex !== index)
            .map((otherName) => playerIdentityFromName(otherName)?.avatarId));
          return (
            <div key={`${index}-${name}`} className="rounded-lg bg-zinc-900 p-3 ring-1 ring-zinc-700">
              <div className="flex items-center gap-2">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-violet-700 text-xl" aria-hidden="true">
                  {identity ? PLAYER_ANIMAL_AVATARS[identity.avatarId] : "🎲"}
                </span>
                <span className="min-w-0">
                  <span className="block text-[10px] font-bold uppercase tracking-wide text-zinc-500">Seat {index + 1}</span>
                  <span className="block truncate text-sm font-bold text-white">{name}</span>
                </span>
              </div>
              <select
                value={identity?.avatarId ?? PLAYER_ANIMAL_NAMES[0]}
                onChange={(event) => {
                  const next = [...names];
                  next[index] = changePlayerAvatar(name, event.target.value as PlayerAnimalName);
                  onChange(next);
                }}
                aria-label={`Avatar for seat ${index + 1}`}
                className="mt-3 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-2 text-xs text-zinc-200"
              >
                {PLAYER_ANIMAL_NAMES.map((animal) => (
                  <option key={animal} value={animal} disabled={usedAvatars.has(animal)}>{PLAYER_ANIMAL_AVATARS[animal]} {animal}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  const next = [...names];
                  next[index] = changeGeneratedPlayerName(name, visibleNames);
                  onChange(next);
                }}
                className="mt-2 w-full rounded-lg bg-zinc-800 px-2 py-2 text-xs font-bold text-zinc-200"
              >
                Change name
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
