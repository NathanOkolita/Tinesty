import type { ReactNode } from "react";

type CollapsiblePanelProps = {
  title: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  className?: string;
  contentClassName?: string;
};

export function CollapsiblePanel({
  title,
  children,
  defaultOpen = false,
  className = "",
  contentClassName = "p-4",
}: CollapsiblePanelProps) {
  return (
    <details
      open={defaultOpen || undefined}
      className={`group rounded-2xl border border-zinc-800 bg-zinc-900/70 ${className}`.trim()}
    >
      <summary className="flex cursor-pointer list-none select-none items-center justify-between gap-3 px-4 py-3 font-bold text-zinc-200">
        <span>{title}</span>
        <span aria-hidden="true" className="text-zinc-500 transition-transform group-open:rotate-180">⌄</span>
      </summary>
      <div className={`border-t border-zinc-800 ${contentClassName}`.trim()}>{children}</div>
    </details>
  );
}
