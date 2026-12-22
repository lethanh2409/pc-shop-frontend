"use client";

import { useState } from "react";
import { MAX_COMPARE, toCompareItem } from "@/lib/compare";
import type { Product } from "@/lib/catalog";
import { useCompare } from "@/lib/compare-context";
import { useHydrated } from "@/lib/use-hydrated";

export function CompareButton({ product, variant = "icon" }: { product: Product; variant?: "icon" | "full" }) {
  const { has, add, remove } = useCompare();
  const [full, setFull] = useState(false);
  const active = useHydrated() && has(product.id);

  function onClick(e: React.MouseEvent) {
    // The card is a link: do not open the product page
    e.preventDefault();
    e.stopPropagation();
    if (active) {
      remove(product.id);
      return;
    }
    const result = add(toCompareItem(product));
    setFull(!result.ok && result.reason === "full");
  }

  const label = full
    ? `Chỉ so sánh tối đa ${MAX_COMPARE} sản phẩm`
    : active
      ? "Bỏ khỏi so sánh"
      : "Thêm vào so sánh";
  const icon = (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 3 4 7l4 4M4 7h16M16 21l4-4-4-4M20 17H4" />
    </svg>
  );

  if (variant === "full") {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        title={label}
        className={`inline-flex h-12 items-center justify-center gap-2 rounded-lg border px-4 font-semibold transition ${
          active ? "border-primary bg-primary/5 text-primary" : "border-border hover:border-primary hover:text-primary"
        } ${full ? "border-danger" : ""}`}
      >
        {icon}
        <span className="sr-only sm:not-sr-only">{active ? "Đang so sánh" : "So sánh"}</span>
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={label}
      title={label}
      className={`grid h-9 w-9 place-items-center rounded-full bg-surface/90 shadow-sm backdrop-blur transition hover:scale-110 ${
        active ? "text-primary" : "text-muted hover:text-primary"
      } ${full ? "ring-2 ring-danger" : ""}`}
    >
      {icon}
    </button>
  );
}
