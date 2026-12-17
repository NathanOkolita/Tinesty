"use client";

import {
  AI_OPPONENTS,
  reconcileAiSeatConfigurations,
  type AiDifficulty,
  type AiOpponentId,
  type AiSeatConfiguration,
} from "@/lib/aiRoster";
import { AiOpponentAvatar } from "@/components/PlayerAvatar";

export { reconcileAiSeatConfigurations };

export function AiOpponentSetup({
  configurations,
  onChange,
}: {
  configurations: readonly AiSeatConfiguration[];
  onChange: (configurations: AiSeatConfiguration[]) => void;
}) {
  if (configurations.length === 0) return null;
  const update = (index: number, patch: Partial<AiSeatConfiguration>) => {
    onChange(configurations.map((configuration, candidateIndex) =>
      candidateIndex === index ? { ...configuration, ...patch } : configuration));
  };
  const randomize = () => {
    const available = [...AI_OPPONENTS];
    const next = configurations.map((configuration) => {
      const index = Math.floor(Math.random() * available.length);
      const [opponent] = available.splice(index, 1);
      return { ...configuration, opponentId: opponent!.id };
    });
    onChange(next);
  };
  return <fieldset className="mt-5 rounded-2xl bg-zinc-950 p-4 ring-1 ring-zinc-800">
    <div className="flex items-center justify-between gap-3">
      <legend className="text-sm font-black text-zinc-200">Computer opponents</legend>
      <button type="button" onClick={randomize} className="rounded-lg bg-violet-800 px-3 py-2 text-xs font-bold text-white">Randomize</button>
    </div>
    <div className="mt-3 space-y-3">{configurations.map((configuration, index) => {
      const selectedElsewhere = new Set(configurations.filter((_, candidateIndex) => candidateIndex !== index).map(({ opponentId }) => opponentId));
      const opponent = AI_OPPONENTS.find(({ id }) => id === configuration.opponentId)!;
      return <div key={index} className="grid grid-cols-[auto_1fr] gap-3 rounded-xl bg-zinc-900 p-3">
        <AiOpponentAvatar opponentId={configuration.opponentId} className="size-16 self-center" />
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <label className="text-xs font-bold text-zinc-400">Computer {index + 1}
          <select value={configuration.opponentId} onChange={(event) => update(index, { opponentId: event.target.value as AiOpponentId })} className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white">
            {AI_OPPONENTS.map((candidate) => <option key={candidate.id} value={candidate.id} disabled={selectedElsewhere.has(candidate.id)}>{candidate.name}</option>)}
          </select>
          <span className="mt-1 block font-normal capitalize text-zinc-500">{opponent.personality}</span>
        </label>
        <label className="text-xs font-bold text-zinc-400">Difficulty
          <select value={configuration.difficulty} onChange={(event) => update(index, { difficulty: event.target.value as AiDifficulty })} className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white">
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="expert">Expert</option>
          </select>
        </label>
        </div>
      </div>;
    })}</div>
  </fieldset>;
}
