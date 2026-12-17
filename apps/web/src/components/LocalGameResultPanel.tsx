import type { ReactNode } from "react";

type ResultTone = "emerald" | "fuchsia" | "violet";

const TONE_CLASSES: Record<ResultTone, string> = {
  emerald: "from-emerald-900/70 to-violet-950/70 ring-emerald-500",
  fuchsia: "from-fuchsia-900/70 to-violet-950 ring-fuchsia-500",
  violet: "from-violet-900/70 to-fuchsia-950/70 ring-violet-500",
};

const EYEBROW_CLASSES: Record<ResultTone, string> = {
  emerald: "text-emerald-200",
  fuchsia: "text-fuchsia-200",
  violet: "text-violet-200",
};

/** Shared portrait result surface; games retain ownership of standings/actions. */
export function LocalGameResultPanel({
  eyebrow,
  headline,
  tone,
  celebration = false,
  children,
  actions,
}: {
  eyebrow: string;
  headline: string | null;
  tone: ResultTone;
  celebration?: boolean;
  children: ReactNode;
  actions: ReactNode;
}) {
  return (
    <main className="mx-auto min-h-dvh w-full max-w-3xl px-4 pb-[var(--tinesty-navigation-offset)] pt-[max(1rem,env(safe-area-inset-top))]">
      <section aria-live="polite" className={`rounded-3xl bg-gradient-to-br p-6 text-center ring-1 ${TONE_CLASSES[tone]}`}>
        {celebration && <p aria-hidden="true" className="text-5xl">🏆</p>}
        <p className={`mt-2 text-xs font-bold uppercase tracking-[0.22em] ${EYEBROW_CLASSES[tone]}`}>{eyebrow}</p>
        {headline && <h1 className="mt-2 text-3xl font-black text-white">{headline}</h1>}
        {children}
        <div className="mt-6 space-y-3">{actions}</div>
      </section>
    </main>
  );
}
