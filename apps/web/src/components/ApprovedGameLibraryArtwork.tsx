import Image from "next/image";
import { APPROVED_GAME_LIBRARY } from "@/lib/gameLibraryDesign";

export function ApprovedGameLibraryArtwork({ gameId, className = "" }: { gameId: string; className?: string }) {
  const item = APPROVED_GAME_LIBRARY.find((candidate) => candidate.id === gameId);
  if (!item) return null;
  return <Image src={item.imageSrc} alt="" width={160} height={160} className={`object-contain ${className}`} aria-hidden="true" />;
}
