"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MAX_COMPARE, MIN_COMPARE } from "@/lib/compare";
import { useCompare } from "@/lib/compare-context";
import { useHydrated } from "@/lib/use-hydrated";
import { RemoteImage } from "./ui";

/** Sticky bar at the bottom of every page while products are picked for comparison. */
export function CompareBar() {
  const { items, remove, clear } = useCompare();
  const pathname = usePathname();
  const hydrated = useHydrated();
  if (!hydrated || items.length === 0 || pathname === "/compare") return null;

  const ready = items.length >= MIN_COMPARE;
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 shadow-[0_-4px_16px_rgba(0,0,0,0.08)] backdrop-blur">
      {/* pr-24: the chat button floats over the right end. On a phone that leaves no room, so the products get their own row. */}
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 py-3 pl-4 pr-24 sm:flex-nowrap">
        <p className="hidden shrink-0 text-sm font-semibold sm:block">
          So sánh ({items.length}/{MAX_COMPARE})
        </p>
        <ul className="flex flex-1 basis-full gap-2 overflow-x-auto sm:basis-0">
          {items.map((item) => (
            <li key={item.id} className="relative flex min-w-40 max-w-56 items-center gap-2 rounded-lg border border-border p-1.5 pr-7">
              <RemoteImage src={item.thumbnail} alt={item.productName} className="h-10 w-10 shrink-0 rounded bg-white" />
              <span className="line-clamp-2 text-xs font-medium">{item.productName}</span>
              <button
                type="button"
                onClick={() => remove(item.id)}
                aria-label={`Bỏ ${item.productName} khỏi so sánh`}
                className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full text-muted hover:bg-surface-muted hover:text-foreground"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
        <button type="button" onClick={clear} className="shrink-0 text-sm text-muted hover:text-foreground">
          Xoá hết
        </button>
        {ready ? (
          <Link
            href={`/compare?ids=${items.map((x) => x.id).join(",")}`}
            className="shrink-0 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            So sánh ngay
          </Link>
        ) : (
          <span className="shrink-0 text-xs text-muted">Chọn thêm {MIN_COMPARE - items.length} sản phẩm</span>
        )}
      </div>
    </div>
  );
}
