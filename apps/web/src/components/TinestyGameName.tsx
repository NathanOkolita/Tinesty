type TinestyGameNameProps = {
  prefix?: string;
  className?: string;
  logoClassName?: string;
};

/**
 * Renders a game name that ends in Tinesty with the approved Tinesty tile
 * standing in for its initial T. The readable name remains available to
 * assistive technology as ordinary text.
 */
export function TinestyGameName({
  prefix,
  className = "",
  logoClassName = "size-[1.15em]",
}: TinestyGameNameProps) {
  const name = prefix ? `${prefix} Tinesty` : "Tinesty";

  return (
    <span className={`inline-flex items-center gap-[0.16em] ${className}`} aria-label={name}>
      {prefix && <span aria-hidden="true">{prefix}</span>}
      <span className="inline-flex items-center gap-[0.02em]" aria-hidden="true">
        <span
          className={`${logoClassName} relative inline-grid shrink-0 rotate-45 place-items-center rounded-[28%] bg-gradient-to-br from-violet-500 via-violet-700 to-purple-950 shadow-[0_0_0.35em_rgba(124,58,237,0.35)] ring-1 ring-violet-300/45`}
        >
          <span className="translate-y-[-0.02em] text-[0.76em] font-black leading-none text-white">
            T
          </span>
        </span>
        <span>inesty</span>
      </span>
    </span>
  );
}

export function GameDisplayName({ name, className = "" }: { name: string; className?: string }) {
  if (name === "Investment Tinesty") {
    return <TinestyGameName prefix="Investment" className={className} />;
  }
  if (name === "Transport Tinesty") {
    return <TinestyGameName prefix="Transport" className={className} />;
  }
  return <span className={className}>{name}</span>;
}
