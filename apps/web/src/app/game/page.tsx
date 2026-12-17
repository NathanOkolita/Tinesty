import { LetterGrid } from "@/components/LetterGrid";

export default function GamePage() {
  return <main className="mx-auto min-h-dvh w-full max-w-3xl px-3 pb-[var(--tinesty-navigation-offset)] pt-[max(1rem,env(safe-area-inset-top))]"><LetterGrid /></main>;
}
