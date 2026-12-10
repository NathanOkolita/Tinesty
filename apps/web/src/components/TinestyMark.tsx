import Image from "next/image";

export function TinestyMark({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <Image
        src="/tinesty-logo-purple-v3.png"
        alt=""
        width={44}
        height={44}
        className="size-11 rounded-xl object-cover shadow-[0_0_16px_rgba(124,58,237,0.28)]"
        aria-hidden="true"
        priority
      />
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
