"use client";

import { useMemo, useState } from "react";
import { HumanPlayerAvatar } from "@/components/PlayerAvatar";
import {
  DICKENS_PLAYER_CHARACTERS,
  PLAYER_AVATAR_BACKGROUNDS,
  generateLocalPlayerIdentity,
  identityForDickensName,
  playerAvatarGender,
  playerAvatarIdsForGender,
  playerAvatarBackgroundColor,
  type HumanPlayerIdentity,
  type PlayerAvatarBackgroundId,
} from "@/lib/playerIdentities";

export function DickensIdentityChooser({
  initialIdentity,
  usedNames = [],
  title = "Choose your Tinesty player",
  confirmLabel = "Use this player",
  onConfirm,
  onCancel,
}: {
  initialIdentity?: HumanPlayerIdentity;
  usedNames?: readonly string[];
  title?: string;
  confirmLabel?: string;
  onConfirm: (identity: HumanPlayerIdentity) => void | Promise<void>;
  onCancel?: () => void;
}) {
  const fallback = useMemo(() => {
    const candidate = initialIdentity ?? generateLocalPlayerIdentity(usedNames, () => 0);
    const gender = DICKENS_PLAYER_CHARACTERS.find((character) => character.name === candidate.displayName)?.gender;
    if (!gender || playerAvatarGender(candidate.avatarId) === gender) return candidate;
    const compatibleIdentity = identityForDickensName(candidate.displayName);
    return compatibleIdentity ? { ...candidate, avatarId: compatibleIdentity.avatarId } : candidate;
  }, [initialIdentity, usedNames]);
  const [identity, setIdentity] = useState(fallback);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const used = useMemo(() => new Set(usedNames.filter((name) => name !== initialIdentity?.displayName)), [initialIdentity?.displayName, usedNames]);
  const matches = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return DICKENS_PLAYER_CHARACTERS.filter((character) => !used.has(character.name)
      && (!normalized || `${character.name} ${character.book} ${character.biography}`.toLowerCase().includes(normalized)));
  }, [query, used]);
  const selectedCharacter = DICKENS_PLAYER_CHARACTERS.find(({ name }) => name === identity.displayName)!;
  const compatibleAvatarIds = playerAvatarIdsForGender(selectedCharacter.gender);

  const selectCharacter = (displayName: string) => {
    setIdentity((current) => {
      const gender = DICKENS_PLAYER_CHARACTERS.find((character) => character.name === displayName)?.gender;
      if (!gender || playerAvatarGender(current.avatarId) === gender) return { ...current, displayName };
      const compatibleIdentity = identityForDickensName(displayName);
      return compatibleIdentity
        ? { ...current, displayName, avatarId: compatibleIdentity.avatarId }
        : { ...current, displayName };
    });
  };

  return <section className="rounded-2xl bg-zinc-900 p-5 ring-1 ring-violet-600/70" aria-label="Dickens player identity chooser">
    <div className="flex items-start gap-4">
      <HumanPlayerAvatar avatarId={identity.avatarId} avatarBackground={identity.avatarBackground} className="size-20 rounded-2xl" />
      <div className="min-w-0 flex-1"><p className="text-xs font-black uppercase tracking-[0.18em] text-violet-300">Player profile</p><h2 className="mt-1 text-xl font-black text-white">{title}</h2><p className="mt-1 truncate text-sm font-bold text-zinc-200">{identity.displayName}</p></div>
    </div>

    <label className="mt-5 block text-xs font-bold uppercase tracking-wide text-zinc-400">Find a character
      <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, book, or description" className="mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-3 text-sm text-white" />
    </label>
    <label className="mt-3 block text-xs font-bold uppercase tracking-wide text-zinc-400">Dickens character
      <select value={identity.displayName} onChange={(event) => selectCharacter(event.target.value)} className="mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-3 text-sm text-white">
        {Array.from(new Set(matches.map(({ book }) => book))).map((book) => <optgroup key={book} label={book}>{matches.filter((character) => character.book === book).map((character) => <option key={character.name} value={character.name}>{character.name}</option>)}</optgroup>)}
      </select>
    </label>
    <div className="mt-3 rounded-xl bg-zinc-950/70 p-3 text-xs leading-5 text-zinc-400"><b className="text-zinc-200">{selectedCharacter.book}</b> · {selectedCharacter.publication}<span className="mt-1 block">{selectedCharacter.biography}</span></div>

    <fieldset className="mt-5"><legend className="text-xs font-bold uppercase tracking-wide text-zinc-400">Profile portrait</legend><p className="mt-1 text-xs text-zinc-500">Choose any {selectedCharacter.gender} portrait for {selectedCharacter.name}.</p><div className="mt-2 grid grid-cols-5 gap-2 sm:grid-cols-6">{compatibleAvatarIds.map((avatarId) => <button key={avatarId} type="button" aria-label={`Choose portrait ${avatarId}`} aria-pressed={identity.avatarId === avatarId} onClick={() => setIdentity((current) => ({ ...current, avatarId }))} className={`rounded-xl p-1 ${identity.avatarId === avatarId ? "bg-violet-500 ring-2 ring-white" : "bg-zinc-800"}`}><HumanPlayerAvatar avatarId={avatarId} avatarBackground={identity.avatarBackground} className="aspect-square w-full rounded-lg" /></button>)}</div></fieldset>
    <fieldset className="mt-5"><legend className="text-xs font-bold uppercase tracking-wide text-zinc-400">Portrait background</legend><div className="mt-2 flex flex-wrap gap-3">{PLAYER_AVATAR_BACKGROUNDS.map((background) => <button key={background.id} type="button" aria-label={`Choose ${background.id} background`} aria-pressed={identity.avatarBackground === background.id} onClick={() => setIdentity((current) => ({ ...current, avatarBackground: background.id as PlayerAvatarBackgroundId }))} className={`size-10 rounded-full ${identity.avatarBackground === background.id ? "ring-2 ring-white ring-offset-2 ring-offset-zinc-900" : "ring-1 ring-white/20"}`} style={{ backgroundColor: playerAvatarBackgroundColor(background.id) }} />)}</div></fieldset>

    <div className={`mt-6 grid gap-2 ${onCancel ? "grid-cols-2" : "grid-cols-1"}`}>{onCancel && <button type="button" disabled={busy} onClick={onCancel} className="rounded-xl bg-zinc-800 px-4 py-3 font-bold text-zinc-200">Cancel</button>}<button type="button" disabled={busy || used.has(identity.displayName)} onClick={() => { setBusy(true); Promise.resolve(onConfirm(identity)).finally(() => setBusy(false)); }} className="rounded-xl bg-violet-600 px-4 py-3 font-black text-white disabled:opacity-50">{busy ? "Saving…" : confirmLabel}</button></div>
  </section>;
}
