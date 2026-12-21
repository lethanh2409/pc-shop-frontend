"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { COMPARE_MAX, COMPARE_MIN } from "@/lib/catalog";
import type { Product } from "@/lib/catalog";
import { compareStore, useCompare } from "@/lib/compare";
import { RemoteImage } from "./ui";

export function CompareButton({ product, variant = "icon" }: { product: Product; variant?: "icon" | "full" }) {
  const active = useCompare().some((i) => i.id === product.id);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(null), 4000);
    return () => clearTimeout(t);
  }, [error]);

  const onClick = () => {
    setError(null);
    compareStore.toggle(product).catch((err: Error) => setError(err.message));
  };
  const label = active ? "Bỏ khỏi so sánh" : "Thêm vào so sánh";
  const icon = (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M8 4v16M8 4L4 8M8 4l4 4M16 20V4M16 20l-4-4M16 20l4-4" />
    </svg>
  );

  if (variant === "full") {
    return (
      <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
        <button
          type="button"
          onClick={onClick}
          className={`inline-flex items-center gap-2 font-semibold transition hover:text-primary ${active ? "text-primary" : "text-muted"}`}
        >
          {icon}
          {label}
        </button>
        {error && (
          <span role="alert" className="text-danger">
            {error}
          </span>
        )}
      </div>
    );
  }
  return (
    <div className="relative">
      <button
        type="button"
        onClick={onClick}
        aria-label={label}
        title={label}
        className={`grid h-9 w-9 place-items-center rounded-full shadow-sm backdrop-blur transition hover:scale-110 ${
          active ? "bg-primary text-primary-foreground" : "bg-surface/90 text-muted hover:text-primary"
        }`}
      >
        {icon}
      </button>
      {error && (
        <span role="alert" className="absolute right-0 top-10 z-10 w-40 rounded-lg bg-ink px-3 py-2 text-xs text-white shadow-lg">
          {error}
        </span>
      )}
    </div>
  );
}

/** Bar with the picked products; hidden while empty, on the compare page and in the admin. */
export function CompareTray() {
  const items = useCompare();
  const pathname = usePathname();
  if (!items.length || pathname === "/compare" || pathname.startsWith("/admin")) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-30 flex justify-center pl-4 pr-20 sm:px-20">
      <section
        aria-label="Sản phẩm so sánh"
        className="pointer-events-auto flex max-w-full flex-wrap items-center gap-3 rounded-2xl border border-border bg-surface p-2.5 shadow-xl"
      >
        <ul className="flex gap-2">
          {items.map((i) => (
            <li key={i.id} className="relative">
              <RemoteImage src={i.thumbnail} alt={i.productName} className="h-10 w-10 rounded-lg border border-border bg-white sm:h-12 sm:w-12" />
              <button
                type="button"
                onClick={() => compareStore.remove(i.id)}
                aria-label={`Bỏ ${i.productName} khỏi so sánh`}
                className="absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-ink text-[10px] text-white"
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
        {items.length >= COMPARE_MIN ? (
          <Link
            href={`/compare?ids=${items.map((i) => i.id).join(",")}`}
            className="whitespace-nowrap rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover"
          >
            So sánh ({items.length}/{COMPARE_MAX})
          </Link>
        ) : (
          <span className="text-xs text-muted sm:text-sm">Chọn thêm sản phẩm cùng loại</span>
        )}
        <button type="button" onClick={compareStore.clear} className="text-sm text-muted hover:text-foreground">
          Xoá hết
        </button>
      </section>
    </div>
  );
}
