"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { readLocalPlayPersonality } from "@/lib/localCareerRepository";
import { localPlayBiography, type LocalPlayPersonality } from "@/lib/localPlayPersonality";
import {
  dickensCharacterForName,
  playerAvatarBackgroundColor,
  playerAvatarFullBodyPath,
  type HumanPlayerIdentity,
} from "@/lib/playerIdentities";

export function PlayerProfileDetails({
  profile,
  profileId,
  buttonLabel = "View profile",
  buttonClassName = "rounded-lg bg-zinc-800 px-3 py-2 text-xs font-semibold text-zinc-200",
}: {
  profile: HumanPlayerIdentity;
  profileId: string;
  buttonLabel?: string;
  buttonClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const [personality, setPersonality] = useState<LocalPlayPersonality | null>(null);
  const [loading, setLoading] = useState(false);
  const character = dickensCharacterForName(profile.displayName);
  const fullBodyPath = playerAvatarFullBodyPath(profile.avatarId);

  useEffect(() => {
    if (!open || profileId === "guest") return;
    let cancelled = false;
    void readLocalPlayPersonality(profileId)
      .then((value) => { if (!cancelled) setPersonality(value); })
      .catch(() => { if (!cancelled) setPersonality(null); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [open, profileId]);

  return <>
    <button type="button" onClick={() => { setLoading(profileId !== "guest"); setOpen(true); }} className={buttonClassName} aria-haspopup="dialog">
      {buttonLabel}
    </button>
    {open && <div className="fixed inset-0 z-[100] grid place-items-center bg-black/80 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}>
      <section role="dialog" aria-modal="true" aria-labelledby={`profile-${profileId}-title`} className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl bg-zinc-900 p-5 shadow-2xl ring-1 ring-violet-500/60">
        <div className="flex items-center justify-between gap-3">
          <div><p className="text-xs font-black uppercase tracking-[0.18em] text-violet-300">Player profile</p><h2 id={`profile-${profileId}-title`} className="mt-1 text-2xl font-black text-white">{profile.displayName}</h2></div>
          <button type="button" onClick={() => setOpen(false)} className="grid size-10 place-items-center rounded-full bg-zinc-800 text-xl text-zinc-200" aria-label="Close player profile">×</button>
        </div>
        {fullBodyPath && <div className="relative mt-4 h-[min(52dvh,30rem)] overflow-hidden rounded-2xl" style={{ backgroundColor: playerAvatarBackgroundColor(profile.avatarBackground) }}>
          <Image src={fullBodyPath} alt={`Full portrait of ${profile.displayName}`} fill sizes="(max-width: 480px) 90vw, 420px" className="object-contain object-bottom" priority />
        </div>}
        {character && <div className="mt-4 rounded-2xl bg-zinc-950/70 p-4 ring-1 ring-zinc-800">
          <p className="text-xs font-black uppercase tracking-[0.16em] text-zinc-500">Dickens biography</p>
          <p className="mt-2 text-sm font-bold text-violet-200">{character.book} · {character.publication}</p>
          <p className="mt-2 text-sm leading-6 text-zinc-300">{character.biography}</p>
        </div>}
        <div className="mt-3 rounded-2xl bg-emerald-950/30 p-4 ring-1 ring-emerald-800/60">
          <p className="text-xs font-black uppercase tracking-[0.16em] text-emerald-300">Tinesty play biography</p>
          <p className="mt-2 text-sm leading-6 text-zinc-200">{loading ? "Reading this player’s story…" : localPlayBiography(personality)}</p>
          {personality && personality.gamesCompleted > 0 && <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold text-zinc-300">
            <span className="rounded-full bg-zinc-800 px-3 py-1.5">{personality.gamesCompleted} completed</span>
            <span className="rounded-full bg-zinc-800 px-3 py-1.5">{Object.keys(personality.gameCounts).length} games explored</span>
            <span className="rounded-full bg-zinc-800 px-3 py-1.5">{personality.opponentIds.length} AI rivals met</span>
          </div>}
          <p className="mt-3 text-[0.68rem] leading-4 text-zinc-500">Built only from completed games stored on this device. It changes as this player’s history grows and resets with local statistics.</p>
        </div>
      </section>
    </div>}
  </>;
}
