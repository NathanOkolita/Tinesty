import Image from "next/image";

export function TinestyMark({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <span
        className="grid size-7 rotate-45 place-items-center rounded-[28%] bg-gradient-to-br from-violet-500 via-violet-600 to-violet-800 shadow-[0_3px_0_#4c1d95,0_5px_10px_rgba(0,0,0,.35),inset_0_1px_0_rgba(255,255,255,.35)]"
        aria-hidden="true"
      >
        <span className="text-lg font-black leading-none text-white">T</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-3" aria-label="Tinesty">
      <Image
        src="/tinesty-logo-purple-v3.png"
        alt=""
        width={56}
        height={56}
        className="size-14 rounded-2xl object-cover shadow-[0_0_22px_rgba(124,58,237,0.3)]"
        aria-hidden="true"
        priority
      />
      <span className="text-3xl font-black tracking-tight text-zinc-50">Tinesty</span>
    </span>
  );
}
