import type { CSSProperties } from "react";
import { AI_OPPONENTS, getAiOpponent, type AiOpponentId } from "@/lib/aiRoster";
import {
  PLAYER_AVATAR_IDS,
  identityForDickensName,
  isPlayerAvatarBackground,
  isPlayerAvatarId,
  playerAvatarBackgroundColor,
  type PlayerAvatarBackgroundId,
  type PlayerAvatarId,
} from "@/lib/playerIdentities";

const PLAYER_SPRITE = "/avatars/tinesty-player-avatars-v1.png";
const OPPONENT_SPRITE = "/avatars/tinesty-ai-opponents-v1.png";

function spriteStyle(index: number, columns: number, rows: number, image: string): CSSProperties {
  const column = index % columns;
  const row = Math.floor(index / columns);
  return {
    backgroundImage: `url(${image})`,
    backgroundRepeat: "no-repeat",
    backgroundSize: `${columns * 100}% ${rows * 100}%`,
    backgroundPosition: `${columns === 1 ? 0 : column / (columns - 1) * 100}% ${rows === 1 ? 0 : row / (rows - 1) * 100}%`,
  };
}

function SpriteAvatar({
  index,
  columns,
  rows,
  image,
  label,
  background,
  className = "",
}: {
  index: number;
  columns: number;
  rows: number;
  image: string;
  label: string;
  background?: string;
  className?: string;
}) {
  return <span
    role="img"
    aria-label={label}
    className={`inline-block shrink-0 overflow-hidden rounded-xl bg-zinc-800 ring-1 ring-white/15 ${className}`}
    style={{ ...spriteStyle(index, columns, rows, image), backgroundColor: background }}
  />;
}

export function HumanPlayerAvatar({
  avatarId,
  avatarBackground = "violet",
  className = "size-10",
}: {
  avatarId: PlayerAvatarId | string;
  avatarBackground?: PlayerAvatarBackgroundId | string;
  className?: string;
}) {
  return <SpriteAvatar
    index={Math.max(0, PLAYER_AVATAR_IDS.indexOf(isPlayerAvatarId(avatarId) ? avatarId : PLAYER_AVATAR_IDS[0]!))}
    columns={5}
    rows={6}
    image={PLAYER_SPRITE}
    label="Victorian player portrait"
    className={className}
    background={playerAvatarBackgroundColor(isPlayerAvatarBackground(avatarBackground) ? avatarBackground : "violet")}
  />;
}

export function GeneratedPlayerAvatar({
  playerName,
  className = "size-10",
}: {
  playerName: string;
  className?: string;
}) {
  const identity = identityForDickensName(playerName);
  return identity
    ? <HumanPlayerAvatar avatarId={identity.avatarId} avatarBackground={identity.avatarBackground} className={className} />
    : <span role="img" aria-label="Generated player avatar" className={`grid shrink-0 place-items-center rounded-xl bg-violet-800 text-white ${className}`}>T</span>;
}

export function AiOpponentAvatar({
  opponentId,
  className = "size-10",
}: {
  opponentId: AiOpponentId;
  className?: string;
}) {
  const index = AI_OPPONENTS.findIndex(({ id }) => id === opponentId);
  const opponent = getAiOpponent(opponentId);
  return <SpriteAvatar
    index={Math.max(0, index)}
    columns={4}
    rows={3}
    image={OPPONENT_SPRITE}
    label={`${opponent?.name ?? "Computer opponent"} portrait`}
    className={className}
  />;
}

export function TinestyPlayerAvatar({
  playerName,
  opponentId,
  avatarId,
  avatarBackground,
  className = "size-10",
}: {
  playerName: string;
  opponentId?: AiOpponentId | null;
  avatarId?: PlayerAvatarId | string | null;
  avatarBackground?: PlayerAvatarBackgroundId | string | null;
  className?: string;
}) {
  return opponentId
    ? <AiOpponentAvatar opponentId={opponentId} className={className} />
    : avatarId && avatarBackground
      ? <HumanPlayerAvatar avatarId={avatarId} avatarBackground={avatarBackground} className={className} />
      : <GeneratedPlayerAvatar playerName={playerName} className={className} />;
}
