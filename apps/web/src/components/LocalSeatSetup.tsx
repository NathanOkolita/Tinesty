"use client";

type LocalSeatSetupProps = {
  totalOptions: readonly number[];
  totalPlayers: number;
  humanPlayers: number;
  onTotalPlayersChange: (count: number) => void;
  onHumanPlayersChange: (count: number) => void;
  computerDescription?: string;
};

function optionGridClass(optionCount: number): string {
  if (optionCount <= 3) return "grid-cols-3";
  if (optionCount === 4) return "grid-cols-4";
  return "grid-cols-4 sm:grid-cols-7";
}

function CountOptions({
  label,
  values,
  selected,
  onSelect,
}: {
  label: string;
  values: readonly number[];
  selected: number;
  onSelect: (value: number) => void;
}) {
  return (
    <fieldset>
      <legend className="text-sm font-bold text-zinc-300">{label}</legend>
      <div className={`mt-2 grid gap-2 ${optionGridClass(values.length)}`}>
        {values.map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => onSelect(value)}
            aria-pressed={selected === value}
            className={`rounded-xl px-2 py-3 text-sm font-black ring-1 ${selected === value
              ? "bg-violet-600 text-white ring-violet-400"
              : "bg-zinc-950 text-zinc-300 ring-zinc-700"}`}
          >
            {value}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** Shared total-seat and local-human setup used by offline Tinesty games. */
export function LocalSeatSetup({
  totalOptions,
  totalPlayers,
  humanPlayers,
  onTotalPlayersChange,
  onHumanPlayersChange,
  computerDescription = "Remaining seats are computer players.",
}: LocalSeatSetupProps) {
  const humanOptions = Array.from({ length: totalPlayers }, (_, index) => index + 1);
  function selectTotal(count: number) {
    onTotalPlayersChange(count);
    if (humanPlayers > count) onHumanPlayersChange(count);
  }
  return (
    <div className="space-y-5">
      <CountOptions label="Players" values={totalOptions} selected={totalPlayers} onSelect={selectTotal} />
      <div>
        <CountOptions label="Human players" values={humanOptions} selected={humanPlayers} onSelect={onHumanPlayersChange} />
        <p className="mt-2 text-xs leading-5 text-zinc-500">{computerDescription}</p>
      </div>
    </div>
  );
}
