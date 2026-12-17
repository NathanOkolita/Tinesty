"use client";

import { useEffect } from "react";
import { useLocalProfiles } from "@/components/LocalProfiles";
import { HumanPlayerAvatar } from "@/components/PlayerAvatar";
import { generatePlayerIdentities, type HumanPlayerIdentity } from "@/lib/playerIdentities";

export function GeneratedPlayerAvatars({ count, identities, onChange }: {
  count: number;
  identities: readonly HumanPlayerIdentity[];
  onChange: (identities: HumanPlayerIdentity[]) => void;
}) {
  const { profiles, activePlayer } = useLocalProfiles();
  useEffect(() => {
    if (count < 1) return;
    const saved = activePlayer.id === "guest"
      ? profiles
      : [activePlayer, ...profiles.filter(({ id }) => id !== activePlayer.id)];
    const selected: HumanPlayerIdentity[] = [];
    for (const profile of saved) {
      if (selected.length >= count) break;
      if (!("avatarId" in profile) || selected.some(({ displayName }) => displayName === profile.displayName)) continue;
      selected.push(profile);
    }
    for (const identity of identities) {
      if (selected.length >= count) break;
      if (!selected.some(({ displayName }) => displayName === identity.displayName)) selected.push(identity);
    }
    if (selected.length < count) selected.push(...generatePlayerIdentities(count - selected.length, Math.random, selected.map(({ displayName }) => displayName)));
    const next = [...identities];
    selected.forEach((identity, index) => { next[index] = identity; });
    const unchanged = selected.every((identity, index) => {
      const current = identities[index];
      return current?.displayName === identity.displayName && current.avatarId === identity.avatarId && current.avatarBackground === identity.avatarBackground;
    });
    if (!unchanged) onChange(next);
  }, [activePlayer, count, identities, onChange, profiles]);

  const visible = identities.slice(0, count);

  return (
    <section className="mt-5 rounded-xl bg-zinc-950/65 p-3 ring-1 ring-zinc-800" aria-label="Human player identities">
      <div className="flex items-center justify-between gap-3">
        <div><h3 className="text-sm font-bold text-zinc-200">Human players</h3><p className="mt-0.5 text-xs text-zinc-500">Tinesty assigns the current profile first, then other saved or generated Dickens players. Profiles can be changed in Settings.</p></div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {visible.map((identity, index) => {
          return <div key={`${index}-${identity.displayName}`} className="rounded-lg bg-zinc-900 p-3 ring-1 ring-zinc-700">
            <div className="flex items-center gap-2"><HumanPlayerAvatar avatarId={identity.avatarId} avatarBackground={identity.avatarBackground} /><span className="min-w-0"><span className="block text-[10px] font-bold uppercase tracking-wide text-zinc-500">Seat {index + 1}</span><span className="block truncate text-sm font-bold text-white">{identity.displayName}</span></span></div>
          </div>;
        })}
      </div>
    </section>
  );
}
