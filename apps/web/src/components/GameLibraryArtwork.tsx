type ArtworkProps = { gameId: string; className?: string };

const tileShadow = "drop-shadow(0 7px 1px rgba(0,0,0,.55)) drop-shadow(0 11px 8px rgba(0,0,0,.35))";

function Tile({ x, y, label, fill = "#7c3aed", width = 34, height = 34, opacity = 1 }: { x: number; y: number; label: string; fill?: string; width?: number; height?: number; opacity?: number }) {
  return <g opacity={opacity} style={{ filter: tileShadow }}>
    <rect x={x} y={y + 5} width={width} height={height} rx="7" fill="#32105f" />
    <rect x={x} y={y} width={width} height={height} rx="7" fill={fill} stroke="rgba(255,255,255,.55)" strokeWidth="1.4" />
    <path d={`M${x + 5} ${y + 4} H${x + width - 6}`} stroke="white" strokeOpacity=".35" strokeWidth="2" strokeLinecap="round" />
    <text x={x + width / 2} y={y + height / 2 + 6} textAnchor="middle" fill="white" fontSize="17" fontWeight="900">{label}</text>
  </g>;
}

function WordSlideArtwork() {
  return <svg viewBox="0 0 220 132" role="img" aria-label="A letter tile sliding across a word grid">
    <defs><linearGradient id="ws-motion" x1="0" x2="1"><stop stopColor="#06b6d4" stopOpacity="0" /><stop offset="1" stopColor="#a78bfa" stopOpacity=".95" /></linearGradient></defs>
    {[0, 1, 2].flatMap((row) => [0, 1, 2, 3].map((column) => <rect key={`${row}-${column}`} x={35 + column * 38} y={11 + row * 38} width="32" height="32" rx="6" fill="#18181b" stroke="#52525b" strokeWidth="1.3" />))}
    <path d="M35 108 H172" stroke="url(#ws-motion)" strokeWidth="10" strokeLinecap="round" />
    <Tile x={35} y={87} label="W" fill="#0d9488" />
    <Tile x={73} y={87} label="O" fill="#0891b2" />
    <Tile x={111} y={87} label="R" fill="#6366f1" />
    <Tile x={158} y={87} label="D" fill="#7c3aed" />
    <path d="M145 102 L158 102" stroke="#fef3c7" strokeWidth="3" strokeLinecap="round" />
    <path d="M153 97 L159 102 L153 107" fill="none" stroke="#fef3c7" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>;
}

function InvestmentArtwork() {
  return <svg viewBox="0 0 220 132" role="img" aria-label="A growing city skyline and rising investment arrow">
    <defs><linearGradient id="it-sky" x1="0" y1="1" x2="0" y2="0"><stop stopColor="#4c1d95" /><stop offset="1" stopColor="#c084fc" /></linearGradient></defs>
    <path d="M31 112 H190" stroke="#a78bfa" strokeOpacity=".5" strokeWidth="3" />
    {[{x:42,y:74,w:35,h:36},{x:83,y:51,w:42,h:59},{x:132,y:26,w:44,h:84}].map((b, index) => <g key={b.x} style={{ filter: tileShadow }}>
      <path d={`M${b.x} ${b.y + 6} h${b.w} v${b.h} h-${b.w}z`} fill="#2e1065" />
      <rect x={b.x} y={b.y} width={b.w} height={b.h} rx="6" fill="url(#it-sky)" stroke="#e9d5ff" strokeOpacity=".65" />
      {[0,1].flatMap(row => [0,1].map(col => <rect key={`${row}-${col}`} x={b.x + 9 + col * 15} y={b.y + 12 + row * 17} width="6" height="7" rx="1" fill="#fef3c7" opacity={index === 0 && row === 1 ? .35 : .9} />))}
    </g>)}
    <path d="M34 82 C76 79 91 55 116 56 C144 57 153 35 181 19" fill="none" stroke="#facc15" strokeWidth="6" strokeLinecap="round" />
    <path d="M167 18 L184 16 L181 33" fill="none" stroke="#facc15" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>;
}

function BustedArtwork() {
  const tiles = [[44,22,"1"],[91,17,"5"],[138,22,"1"],[44,69,"5"],[91,74,"1"],[138,69,"5"]] as const;
  return <svg viewBox="0 0 220 132" role="img" aria-label="Six high-scoring number tiles bursting with excitement">
    <g stroke="#facc15" strokeWidth="3" strokeLinecap="round">
      <path d="M25 20 v-10 M20 15 h10 M194 17 v-10 M189 12 h10 M25 111 v10 M20 116 h10 M194 111 v10 M189 116 h10" />
      <path d="M31 28 l-7-7 M188 27 l7-7 M31 104 l-7 7 M188 104 l7 7" stroke="#f472b6" />
    </g>
    {tiles.map(([x,y,label], index) => <Tile key={`${x}-${y}`} x={x} y={y} label={label} fill={index % 2 ? "#e11d48" : "#7c3aed"} width={36} height={36} />)}
  </svg>;
}

function RunDownArtwork() {
  return <svg viewBox="0 0 220 132" role="img" aria-label="A powerful 10 and 2 clearing a pile of tiles">
    <path d="M34 65 C52 30 72 19 95 23" fill="none" stroke="#f59e0b" strokeWidth="5" strokeLinecap="round" />
    <path d="M183 65 C164 98 146 111 124 106" fill="none" stroke="#22d3ee" strokeWidth="5" strokeLinecap="round" />
    <g opacity=".45"><Tile x={76} y={43} label="7" fill="#475569" /><Tile x={109} y={43} label="9" fill="#475569" /></g>
    <g transform="rotate(-9 82 67)"><Tile x={54} y={43} label="10" fill="#f97316" width={49} height={49} /></g>
    <g transform="rotate(8 140 67)"><Tile x={117} y={43} label="2" fill="#06b6d4" width={49} height={49} /></g>
    <path d="M102 20 l7 -13 l7 13 l14 -6 l-6 14 l13 7 l-16 3" fill="#facc15" opacity=".85" />
  </svg>;
}

function FrustrationArtwork() {
  return <svg viewBox="0 0 220 132" role="img" aria-label="Colorful tile sets and runs snapping into place">
    <path d="M110 9 v18 M101 18 h18" stroke="#f472b6" strokeWidth="4" strokeLinecap="round" />
    <path d="M26 30 C42 14 57 12 72 20 M194 98 C179 116 161 119 146 112" fill="none" stroke="#facc15" strokeWidth="4" strokeLinecap="round" />
    <g transform="rotate(-5 77 52)"><Tile x={36} y={35} label="7" fill="#e11d48" /><Tile x={74} y={35} label="7" fill="#0d9488" /><Tile x={112} y={35} label="7" fill="#7c3aed" /></g>
    <g transform="rotate(4 125 91)"><Tile x={55} y={77} label="4" fill="#ea580c" /><Tile x={93} y={77} label="5" fill="#0891b2" /><Tile x={131} y={77} label="6" fill="#7c3aed" /></g>
    <path d="M175 53 l10 -8 M179 64 h14 M174 75 l11 9" stroke="#a78bfa" strokeWidth="4" strokeLinecap="round" />
  </svg>;
}

function TransportArtwork() {
  return <svg viewBox="0 0 220 132" role="img" aria-label="Cars, trains, and ships joining an orthogonal transport network">
    <path d="M109 9 V123 M26 66 H194" stroke="#475569" strokeWidth="21" strokeLinecap="round" />
    <path d="M109 9 V123 M26 66 H194" stroke="#e4e4e7" strokeWidth="3" strokeDasharray="10 8" />
    <circle cx="109" cy="66" r="19" fill="#7c3aed" stroke="#c4b5fd" strokeWidth="3" style={{ filter: tileShadow }} />
    <circle cx="109" cy="66" r="5" fill="white" />
    <g transform="translate(40 46)" style={{ filter: tileShadow }}><rect width="42" height="24" rx="7" fill="#f97316" stroke="#fed7aa" /><circle cx="10" cy="24" r="5" fill="#18181b" /><circle cx="32" cy="24" r="5" fill="#18181b" /><path d="M9 8 h22 l5 8 h-32z" fill="#ffedd5" opacity=".8" /></g>
    <g transform="translate(126 14)" style={{ filter: tileShadow }}><rect width="48" height="26" rx="7" fill="#0ea5e9" stroke="#bae6fd" /><rect x="7" y="6" width="12" height="8" rx="2" fill="#e0f2fe" /><rect x="25" y="6" width="12" height="8" rx="2" fill="#e0f2fe" /><circle cx="11" cy="27" r="5" fill="#18181b" /><circle cx="37" cy="27" r="5" fill="#18181b" /></g>
    <g transform="translate(133 88)" style={{ filter: tileShadow }}><path d="M2 13 h51 l-9 18 h-32z" fill="#14b8a6" stroke="#99f6e4" /><path d="M14 13 v-11 h22 v11" fill="#0f766e" stroke="#99f6e4" /><path d="M7 34 q10 7 20 0 q10 7 20 0" fill="none" stroke="#67e8f9" strokeWidth="3" /></g>
  </svg>;
}

export function GameLibraryArtwork({ gameId, className = "" }: ArtworkProps) {
  const artwork = gameId === "word-slide" ? <WordSlideArtwork />
    : gameId === "investment-dynasty" ? <InvestmentArtwork />
      : gameId === "high-roller" ? <BustedArtwork />
        : gameId === "transport-tinesty" ? <TransportArtwork />
          : gameId === "run-down" ? <RunDownArtwork />
            : <FrustrationArtwork />;
  return <span className={`block overflow-hidden rounded-2xl bg-gradient-to-br from-zinc-800 via-zinc-900 to-black ring-1 ring-white/10 ${className}`} aria-hidden="true">{artwork}</span>;
}
