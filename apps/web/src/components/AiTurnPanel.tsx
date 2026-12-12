import { AiOpponentBadge } from "@/components/AiOpponentBadge";
import type { AiDifficulty, AiOpponentId } from "@/lib/aiRoster";

export function AiTurnPanel({
  eyebrow,
  playerName,
  opponentId,
  difficulty,
  description,
  onPlayNow,
  className = "",
}: {
  eyebrow?: string;
  playerName: string;
  opponentId: AiOpponentId | null;
  difficulty: AiDifficulty | null;
  description: string;
  onPlayNow: () => void;
  className?: string;
}) {
  return (
    <section className={`rounded-3xl bg-zinc-900 p-7 text-center ring-1 ring-violet-700 ${className}`}>
      {eyebrow && <p className="text-xs font-bold uppercase tracking-[0.22em] text-violet-300">{eyebrow}</p>}
      <h1 className="mt-2 text-2xl font-black text-white">{playerName} is playing</h1>
      <AiOpponentBadge opponentId={opponentId} difficulty={difficulty} className="mt-3" />
      <p className="mt-3 text-sm text-zinc-400">{description}</p>
      <button type="button" onClick={onPlayNow} className="mt-5 w-full rounded-xl bg-violet-600 px-4 py-3 font-black text-white">
        Play now
      </button>
    </section>
  );
}
