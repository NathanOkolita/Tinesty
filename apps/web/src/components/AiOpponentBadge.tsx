import { getAiOpponent, type AiDifficulty, type AiOpponentId } from "@/lib/aiRoster";
import { AiOpponentAvatar } from "@/components/PlayerAvatar";

export function AiOpponentBadge({
  opponentId,
  difficulty,
  className = "",
}: {
  opponentId: AiOpponentId | null;
  difficulty: AiDifficulty | null;
  className?: string;
}) {
  if (!opponentId || !difficulty) return null;
  const opponent = getAiOpponent(opponentId);
  if (!opponent) return null;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full bg-violet-400/10 py-1 pl-1 pr-2 text-[10px] font-bold capitalize tracking-wide text-violet-200 ring-1 ring-violet-500/25 ${className}`}>
      <AiOpponentAvatar opponentId={opponentId} className="size-6 rounded-full" />
      <span>{opponent.name} · {difficulty} · {opponent.personality}</span>
    </span>
  );
}
