"use client";

import { useEffect, useState } from "react";
import { discountPercent, formatPrice } from "@/lib/catalog";
import type { Product } from "@/lib/catalog";
import type { Candidate } from "@/lib/builder";
import type { Page } from "@/lib/types";
import { useAsync } from "@/lib/use-async";
import { Alert, EmptyState, Pagination, RemoteImage, Spinner } from "@/components/ui";

export interface PickerTab {
  key: string;
  label: string;
}

/**
 * Lists products for one slot. `fetch` returns candidates (saved builds use the
 * compatibility-filtered endpoint; guests get the plain catalog).
 */
export function PartPicker({
  fetchKey,
  fetch,
  tabs,
  searchable,
  selectedIds,
  note,
  onSelect,
}: {
  fetchKey: string;
  fetch: (page: number, tab: string, keyword: string) => Promise<Page<Candidate>>;
  tabs?: PickerTab[];
  searchable?: boolean;
  selectedIds: number[];
  note?: string;
  onSelect: (product: Product) => Promise<void>;
}) {
  const [tab, setTab] = useState(tabs?.[0]?.key ?? "");
  const [page, setPage] = useState(0);
  const [input, setInput] = useState("");
  const [keyword, setKeyword] = useState("");
  const [picking, setPicking] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!searchable) return;
    const t = setTimeout(() => {
      setKeyword(input.trim());
      setPage(0);
    }, 350);
    return () => clearTimeout(t);
  }, [input, searchable]);

  const { data, error: loadError, loading } = useAsync(`${fetchKey}:${tab}:${keyword}:${page}`, () =>
    fetch(page, tab, keyword),
  );

  async function pick(p: Product) {
    setPicking(p.id);
    setError(null);
    try {
      await onSelect(p);
    } catch (err) {
      setError((err as Error).message);
      setPicking(null);
    }
  }

  return (
    <div className="space-y-4">
      {note && <p className="rounded-lg bg-surface-muted px-3 py-2 text-sm text-muted">{note}</p>}
      {(tabs?.length ?? 0) > 1 && (
        <div className="flex gap-1 overflow-x-auto">
          {tabs!.map((t) => (
            <button
              key={t.key}
              onClick={() => {
                setTab(t.key);
                setPage(0);
              }}
              className={`shrink-0 rounded-full border px-3 py-1 text-sm font-medium ${
                tab === t.key ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-primary"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}
      {searchable && (
        <input
          type="search"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Tìm theo tên hoặc mã…"
          aria-label="Tìm linh kiện"
          className="h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm outline-none focus:border-primary"
        />
      )}
      {(error || loadError) && <Alert>{error ?? loadError}</Alert>}

      {!data && loading ? (
        <div className="grid h-40 place-items-center text-muted">
          <Spinner className="h-5 w-5" />
        </div>
      ) : data && data.content.length === 0 ? (
        <EmptyState>Không có linh kiện phù hợp.</EmptyState>
      ) : (
        <ul className={`divide-y divide-border rounded-xl border border-border ${loading ? "opacity-60" : ""}`}>
          {data?.content.map(({ product: p, compatibility, warnings }) => {
            const selected = selectedIds.includes(p.id);
            const pct = discountPercent(p);
            return (
              <li key={p.id} className="flex items-center gap-3 p-3">
                <RemoteImage src={p.thumbnail} alt={p.productName} className="h-16 w-16 shrink-0 rounded-lg border border-border bg-white" />
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-sm font-semibold">{p.productName}</p>
                  <p className="text-xs text-muted">
                    {p.brandName ?? ""}
                    {p.specifications.length > 0 &&
                      `${p.brandName ? " · " : ""}${p.specifications
                        .slice(0, 3)
                        .map((s) => `${s.value}${s.unit ? " " + s.unit : ""}`)
                        .join(" · ")}`}
                  </p>
                  <p className="mt-0.5 text-sm">
                    <b className="text-primary tabular-nums">{formatPrice(p.finalPrice)}</b>
                    {pct !== null && pct > 0 && <span className="ml-2 text-xs text-muted line-through">{formatPrice(p.price)}</span>}
                    {p.status === "OUT_OF_STOCK" && <span className="ml-2 text-xs font-medium text-amber-600">Hết hàng</span>}
                  </p>
                  {compatibility === "UNKNOWN" && (
                    <p className="text-xs text-amber-600 dark:text-amber-400">Chưa đủ thông số để kiểm tra tương thích</p>
                  )}
                  {warnings.map((w, i) => (
                    <p key={i} className="text-xs text-amber-600 dark:text-amber-400">
                      ! {w}
                    </p>
                  ))}
                </div>
                <button
                  onClick={() => pick(p)}
                  disabled={selected || picking !== null}
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground transition hover:bg-primary-hover disabled:opacity-50"
                >
                  {picking === p.id && <Spinner className="h-3.5 w-3.5" />}
                  {selected ? "Đã chọn" : "Chọn"}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <Pagination page={page} totalPages={data?.totalPages ?? 0} onChange={setPage} />
    </div>
  );
}
