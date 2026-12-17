import { LetterGrid } from "@/components/LetterGrid";

/** Backward-compatible route for older installed bundles; there is only one game flow. */
export default function LegacyCompetitionRoute() {
  return <main className="mx-auto min-h-dvh w-full max-w-3xl px-3 pb-[var(--tinesty-navigation-offset)] pt-[max(1rem,env(safe-area-inset-top))]"><LetterGrid /></main>;
}
