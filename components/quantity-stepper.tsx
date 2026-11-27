"use client";

import { useState } from "react";

/** − [n] + control. Typing commits on blur/Enter so each keystroke isn't an API call. */
export function QuantityStepper({
  value,
  min = 1,
  max = 99,
  onChange,
  disabled,
}: {
  value: number;
  min?: number;
  max?: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}) {
  const [draft, setDraft] = useState<string | null>(null);

  const commit = () => {
    if (draft === null) return;
    const n = Math.min(max, Math.max(min, Math.floor(Number(draft)) || min));
    setDraft(null);
    if (n !== value) onChange(n);
  };

  const btn =
    "grid h-9 w-9 place-items-center text-lg font-medium transition hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-40";
  return (
    <div className="inline-flex items-center overflow-hidden rounded-lg border border-border bg-surface">
      <button type="button" className={btn} onClick={() => onChange(value - 1)} disabled={disabled || value <= min} aria-label="Giảm">
        −
      </button>
      <input
        value={draft ?? String(value)}
        onChange={(e) => setDraft(e.target.value.replace(/\D/g, ""))}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), commit())}
        disabled={disabled}
        inputMode="numeric"
        aria-label="Số lượng"
        className="h-9 w-12 border-x border-border bg-transparent text-center text-sm font-semibold tabular-nums outline-none"
      />
      <button type="button" className={btn} onClick={() => onChange(value + 1)} disabled={disabled || value >= max} aria-label="Tăng">
        +
      </button>
    </div>
  );
}
