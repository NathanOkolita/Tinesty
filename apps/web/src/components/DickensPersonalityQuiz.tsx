"use client";

import { useMemo, useState } from "react";
import { HumanPlayerAvatar } from "@/components/PlayerAvatar";
import {
  DICKENS_PERSONALITY_QUESTIONS,
  matchDickensPersonality,
  type DickensPersonalityResult,
} from "@/lib/dickensPersonalityQuiz";
import type { HumanPlayerIdentity, PlayerGender } from "@/lib/playerIdentities";

export function DickensPersonalityQuiz({
  excludedNames = [],
  onConfirm,
  onCancel,
}: {
  excludedNames?: readonly string[];
  onConfirm: (identity: HumanPlayerIdentity) => void | Promise<void>;
  onCancel: () => void;
}) {
  const [answers, setAnswers] = useState<number[]>([]);
  const [gender, setGender] = useState<PlayerGender | null>(null);
  const [busy, setBusy] = useState(false);
  const question = DICKENS_PERSONALITY_QUESTIONS[answers.length];
  const result = useMemo<DickensPersonalityResult | null>(
    () => gender && answers.length === DICKENS_PERSONALITY_QUESTIONS.length
      ? matchDickensPersonality(answers, gender, excludedNames)
      : null,
    [answers, excludedNames, gender],
  );

  return <section className="rounded-2xl bg-zinc-950/70 p-4 ring-1 ring-violet-600/70" aria-label="Optional Dickens personality test">
    <div className="flex items-center justify-between gap-3">
      <div><p className="text-xs font-black uppercase tracking-[0.18em] text-violet-300">Optional personality test</p><h3 className="mt-1 font-black text-white">Find your Dickens character</h3></div>
      <button type="button" onClick={onCancel} disabled={busy} className="rounded-lg bg-zinc-800 px-3 py-2 text-xs font-bold text-zinc-300">Close</button>
    </div>
    {!gender && <div className="mt-5">
      <p className="text-lg font-bold leading-7 text-white">Would you like a male or female character?</p>
      <p className="mt-1 text-sm text-zinc-400">This keeps your matched Dickens name and portrait consistent.</p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <button type="button" onClick={() => setGender("female")} className="rounded-xl bg-zinc-900 px-4 py-4 font-black text-zinc-100 ring-1 ring-zinc-700 transition hover:bg-violet-950 hover:ring-violet-500">Female</button>
        <button type="button" onClick={() => setGender("male")} className="rounded-xl bg-zinc-900 px-4 py-4 font-black text-zinc-100 ring-1 ring-zinc-700 transition hover:bg-violet-950 hover:ring-violet-500">Male</button>
      </div>
    </div>}
    {!result && gender && question && <>
      <div className="mt-4 flex items-center justify-between text-xs text-zinc-500"><span>Question {answers.length + 1} of 10</span><span>{Math.round(answers.length / 10 * 100)}%</span></div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-800"><div className="h-full rounded-full bg-violet-500 transition-all" style={{ width: `${answers.length / 10 * 100}%` }} /></div>
      <p className="mt-5 text-lg font-bold leading-7 text-white">{question.prompt}</p>
      <div className="mt-4 grid gap-2">{question.options.map((option, index) => <button key={option.label} type="button" onClick={() => setAnswers((current) => [...current, index])} className="rounded-xl bg-zinc-900 px-4 py-3 text-left text-sm font-semibold text-zinc-200 ring-1 ring-zinc-700 transition hover:bg-violet-950 hover:ring-violet-500">{option.label}</button>)}</div>
      <button type="button" onClick={() => answers.length > 0 ? setAnswers((current) => current.slice(0, -1)) : setGender(null)} className="mt-3 text-xs font-bold text-zinc-400">← {answers.length > 0 ? "Previous question" : "Change male or female"}</button>
    </>}
    {result && <div className="mt-5 text-center">
      <HumanPlayerAvatar avatarId={result.identity.avatarId} avatarBackground={result.identity.avatarBackground} className="mx-auto size-24 rounded-2xl" />
      <p className="mt-4 text-xs font-black uppercase tracking-[0.18em] text-emerald-300">Your closest match</p>
      <h3 className="mt-1 text-2xl font-black text-white">{result.character.name}</h3>
      <p className="mt-1 text-sm font-semibold text-violet-200">{result.summary}</p>
      <p className="mt-3 text-xs leading-5 text-zinc-400"><b className="text-zinc-200">{result.character.book}</b> · {result.character.biography}</p>
      <div className="mt-5 grid grid-cols-2 gap-2"><button type="button" disabled={busy} onClick={() => { setAnswers([]); setGender(null); }} className="rounded-xl bg-zinc-800 px-4 py-3 font-bold text-zinc-200">Retake</button><button type="button" disabled={busy} onClick={() => { setBusy(true); Promise.resolve(onConfirm(result.identity)).finally(() => setBusy(false)); }} className="rounded-xl bg-violet-600 px-4 py-3 font-black text-white disabled:opacity-50">{busy ? "Saving…" : "Use this character"}</button></div>
    </div>}
  </section>;
}
