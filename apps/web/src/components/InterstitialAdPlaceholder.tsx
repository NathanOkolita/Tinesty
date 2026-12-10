"use client";

type Props = { open: boolean; onClose: () => void };

export function InterstitialAdPlaceholder({ open, onClose }: Props) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[90] grid place-items-center bg-black/80 p-5" role="dialog" aria-modal="true" aria-label="Advertisement placeholder">
      <section className="w-full max-w-sm rounded-2xl bg-zinc-900 p-6 text-center shadow-2xl ring-1 ring-zinc-700">
        <p className="text-xs font-semibold uppercase tracking-[.2em] text-zinc-500">Sponsored break</p>
        <div className="my-5 grid min-h-48 place-items-center rounded-xl border-2 border-dashed border-zinc-700 bg-zinc-950 px-5 text-zinc-500">
          <span><strong className="block text-lg text-zinc-300">AdMob placement</strong>Test placeholder — no ad is being loaded.</span>
        </div>
        <button type="button" autoFocus onClick={onClose} className="w-full rounded-lg bg-violet-600 px-4 py-3 font-semibold text-white">Continue to score</button>
      </section>
    </div>
  );
}

