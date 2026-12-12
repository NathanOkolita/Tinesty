import { getAiOpponent, type AiDifficulty, type AiOpponentId } from "@/lib/aiRoster";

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
    <span className={`inline-flex rounded-full bg-violet-400/10 px-2 py-1 text-[10px] font-bold capitalize tracking-wide text-violet-200 ring-1 ring-violet-500/25 ${className}`}>
      {difficulty} · {opponent.personality}
    </span>
  );
}
