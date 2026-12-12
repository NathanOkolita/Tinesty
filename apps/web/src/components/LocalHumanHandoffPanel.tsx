"use client";

import type { ReactNode } from "react";

export function LocalHumanHandoffPanel({
  eyebrow = "Pass the device",
  playerName,
  description,
  confirmLabel,
  onConfirm,
  accent = "violet",
  children,
}: {
  eyebrow?: string;
  playerName: string;
  description: string;
  confirmLabel?: string;
  onConfirm: () => void;
  accent?: "violet" | "fuchsia";
  children?: ReactNode;
}) {
  const eyebrowClass = accent === "fuchsia" ? "text-fuchsia-300" : "text-violet-300";
  const borderClass = accent === "fuchsia" ? "border-fuchsia-600" : "border-violet-600";

  return (
    <section
      role="dialog"
      aria-modal="true"
      aria-label={`${playerName}'s private turn`}
      className={`w-full max-w-md rounded-3xl border ${borderClass} bg-zinc-900 p-6 text-center shadow-2xl`}
    >
      <p className={`text-xs font-bold uppercase tracking-[0.22em] ${eyebrowClass}`}>{eyebrow}</p>
      <h2 className="mt-2 text-3xl font-black text-white">{playerName}&apos;s turn</h2>
      <p className="mt-3 text-sm leading-6 text-zinc-400">{description}</p>
      {children}
      <button
        type="button"
        onClick={onConfirm}
        className="mt-6 w-full rounded-xl bg-violet-600 px-4 py-3 font-black text-white shadow-lg hover:bg-violet-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-300"
      >
        {confirmLabel ?? `I'm ${playerName}`}
      </button>
    </section>
  );
}
