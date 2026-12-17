import { AiOpponentBadge } from "@/components/AiOpponentBadge";
import { TinestyPlayerAvatar } from "@/components/PlayerAvatar";
import type { AiDifficulty, AiOpponentId } from "@/lib/aiRoster";
import type { PlayerAvatarBackgroundId, PlayerAvatarId } from "@/lib/playerIdentities";

export function AiTurnPanel({
  eyebrow,
  playerName,
  avatarId,
  avatarBackground,
  opponentId,
  difficulty,
  description,
  onPlayNow,
  className = "",
}: {
  eyebrow?: string;
  playerName: string;
  avatarId?: PlayerAvatarId | null;
  avatarBackground?: PlayerAvatarBackgroundId | null;
  opponentId: AiOpponentId | null;
  difficulty: AiDifficulty | null;
  description: string;
  onPlayNow: () => void;
  className?: string;
}) {
  return (
    <section className={`rounded-3xl bg-zinc-900 p-7 text-center ring-1 ring-violet-700 ${className}`}>
      {(opponentId || avatarId) && <TinestyPlayerAvatar playerName={playerName} opponentId={opponentId} avatarId={avatarId} avatarBackground={avatarBackground} className="mx-auto mb-4 size-24 rounded-2xl" />}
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
