"use client";

import { localGameLeavePrompt } from "@/lib/localGameLeave";

export function LocalGameLeaveButton({
  onLeave,
  saveError,
  label = "Leave game",
  className = "mt-4 w-full rounded-xl bg-zinc-900 px-4 py-3 text-sm font-bold text-zinc-300 ring-1 ring-zinc-700",
}: {
  onLeave: () => void;
  saveError?: string | null;
  label?: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={() => {
        if (window.confirm(localGameLeavePrompt(Boolean(saveError)))) onLeave();
      }}
      className={className}
    >
      {label}
    </button>
  );
}
