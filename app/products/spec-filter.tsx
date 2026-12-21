"use client";

import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import type { FacetSpec } from "@/lib/catalog";

/** Longer lists are cut; a number with more values gets a from–to range instead, unless some are already ticked. */
const MAX_BOXES = 8;

// The API matches values without regard to case.
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export function SpecFilter({
  spec: s,
  selected,
  onChange,
}: {
  spec: FacetSpec;
  selected: string[];
  onChange: (values: string[]) => void;
}) {
  const [all, setAll] = useState(false);
  // A comma separates values in the URL syntax, so such values can't be filtered on.
  const values = s.values.filter((v) => !v.value.includes(","));
  const range = selected.find((v) => v.includes(".."));
  const title = `${s.specKey}${s.unit ? ` (${s.unit})` : ""}`;

  if (s.dataType === "NUMBER" && (range !== undefined || (!selected.length && values.length > MAX_BOXES))) {
    const [from = "", to = ""] = range?.split("..") ?? [];
    return (
      <FilterGroup title={title}>
        <RangeForm
          key={range ?? ""}
          label={s.specKey}
          min={from}
          max={to}
          minHint={values[0]?.value ?? "Từ"}
          maxHint={values.at(-1)?.value ?? "Đến"}
          onApply={(a, b) => onChange(a || b ? [`${a}..${b}`] : [])}
        />
      </FilterGroup>
    );
  }

  const isOn = (v: string) => selected.some((x) => same(x, v));
  // Ticked values that no longer match anything stay listed so they can be unticked.
  const options = [...values, ...selected.filter((v) => !values.some((o) => same(o.value, v))).map((value) => ({ value, count: 0 }))];
  if (!options.length) return null;
  const shown = all ? options : options.filter((o, i) => i < MAX_BOXES || isOn(o.value));

  return (
    <FilterGroup title={title}>
      <div className="flex flex-col">
        {shown.map((o) => (
          <label key={o.value} className="flex cursor-pointer items-center gap-2 rounded-md px-1 py-1 text-sm hover:text-primary">
            <input
              type="checkbox"
              className="accent-primary"
              checked={isOn(o.value)}
              onChange={() => onChange(isOn(o.value) ? selected.filter((v) => !same(v, o.value)) : [...selected, o.value])}
            />
            <span className="min-w-0 flex-1 break-words">{o.value}</span>
            <span className="text-xs text-muted tabular-nums">{o.count}</span>
          </label>
        ))}
      </div>
      {options.length > MAX_BOXES && (
        <button onClick={() => setAll(!all)} className="mt-1 px-1 text-xs font-semibold text-primary hover:underline">
          {all ? "Thu gọn" : `Xem tất cả ${options.length}`}
        </button>
      )}
    </FilterGroup>
  );
}

/** From–to inputs; either side may be empty. `money`: whole đồng, "10.000.000" accepted. */
export function RangeForm({
  label,
  min,
  max,
  minHint,
  maxHint,
  money,
  onApply,
}: {
  label: string;
  min: string;
  max: string;
  minHint: string;
  maxHint: string;
  money?: boolean;
  onApply: (min: string, max: string) => void;
}) {
  const [from, setFrom] = useState(min);
  const [to, setTo] = useState(max);
  const [error, setError] = useState<string | null>(null);

  function submit(e: FormEvent) {
    e.preventDefault();
    const clean = (v: string) => (money ? v.replace(/[.,\s]/g, "") : v.trim().replace(",", "."));
    const a = clean(from);
    const b = clean(to);
    const valid = money ? /^\d*$/ : /^(\d+(\.\d{1,2})?)?$/;
    if (!valid.test(a) || !valid.test(b)) return setError(money ? "Chỉ nhập số" : "Nhập số, tối đa 2 chữ số thập phân");
    if (a && b && Number(a) > Number(b)) return setError("“Từ” không được lớn hơn “đến”");
    setError(null);
    onApply(a, b);
  }

  const input = "h-9 w-full min-w-0 rounded-lg border border-border bg-surface px-2 text-sm outline-none focus:border-primary";
  return (
    <form onSubmit={submit}>
      <div className="flex items-center gap-1.5">
        <input value={from} onChange={(e) => setFrom(e.target.value)} inputMode="decimal" placeholder={minHint} aria-label={`${label} từ`} className={input} />
        <span className="text-muted">–</span>
        <input value={to} onChange={(e) => setTo(e.target.value)} inputMode="decimal" placeholder={maxHint} aria-label={`${label} đến`} className={input} />
        <button type="submit" className="h-9 shrink-0 rounded-lg bg-surface-muted px-3 text-sm font-semibold hover:bg-border">
          Lọc
        </button>
      </div>
      {error && <p className="mt-1 text-xs text-danger">{error}</p>}
    </form>
  );
}

export function FilterGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-border bg-surface p-4">
      <h2 className="mb-2.5 text-sm font-bold uppercase tracking-wide">{title}</h2>
      {children}
    </div>
  );
}
