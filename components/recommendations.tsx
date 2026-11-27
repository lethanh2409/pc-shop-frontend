"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { ReactNode } from "react";
import { useAuth } from "@/lib/auth-context";
import { useCart } from "@/lib/cart-context";
import { formatPrice } from "@/lib/catalog";
import type { Product } from "@/lib/catalog";
import { recommendApi } from "@/lib/recommend";
import { useAsync } from "@/lib/use-async";
import { ProductCard } from "./product-card";
import { Alert, Button, RemoteImage } from "./ui";

interface RailItem {
  product: Product;
  soldQuantity?: number;
  rank?: number;
}

/** Horizontal, snap-scrolling row of product cards with prev/next on desktop. */
export function ProductRail({ items }: { items: RailItem[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const scroll = (dir: 1 | -1) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.8, behavior: "smooth" });
  const arrow =
    "absolute top-1/3 z-10 hidden h-10 w-10 place-items-center rounded-full border border-border bg-surface text-lg shadow-md transition hover:border-primary hover:text-primary md:grid";
  return (
    <div className="relative">
      <div ref={ref} className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-4 pb-2 [scrollbar-width:thin]">
        {items.map((it) => (
          <div key={it.product.id} className="w-[46%] shrink-0 snap-start sm:w-[31%] lg:w-[23%] xl:w-[19%]">
            <ProductCard product={it.product} soldQuantity={it.soldQuantity} rank={it.rank} />
          </div>
        ))}
      </div>
      {items.length > 4 && (
        <>
          <button type="button" aria-label="Xem trước" onClick={() => scroll(-1)} className={`${arrow} -left-4`}>
            ‹
          </button>
          <button type="button" aria-label="Xem tiếp" onClick={() => scroll(1)} className={`${arrow} -right-4`}>
            ›
          </button>
        </>
      )}
    </div>
  );
}

function RailSkeleton() {
  return (
    <div className="flex gap-4 overflow-hidden">
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="h-80 w-[46%] shrink-0 animate-pulse rounded-xl bg-surface-muted sm:w-[31%] lg:w-[23%] xl:w-[19%]" />
      ))}
    </div>
  );
}

function RecSection({
  title,
  subtitle,
  action,
  className = "",
  children,
}: {
  title: ReactNode;
  subtitle?: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={className}>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
          {subtitle && <p className="text-muted">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

// ---- home ------------------------------------------------------------------

export function TrendingSection() {
  const { data, error } = useAsync("rec:trending", () => recommendApi.trending(10));
  // Optional section: hide on error or when there is nothing hot yet.
  if (error || (data && data.length === 0)) return null;
  return (
    <RecSection title="🔥 Đang hot" subtitle="Được đặt mua nhiều nhất vài ngày qua">
      {data ? <ProductRail items={data.map((product, i) => ({ product, rank: i + 1 }))} /> : <RailSkeleton />}
    </RecSection>
  );
}

const BEST_SELLER_DAYS = [
  { days: 7, label: "7 ngày" },
  { days: 30, label: "30 ngày" },
  { days: 90, label: "90 ngày" },
];

export function BestSellersSection() {
  const [days, setDays] = useState(30);
  const { data, error, loading } = useAsync(`rec:best:${days}`, () => recommendApi.bestSellers({ days, limit: 10 }));
  // Hide entirely only when the default window is empty; other windows show an empty note.
  if (error || (days === 30 && data && data.length === 0 && !loading)) return null;
  return (
    <RecSection
      title="Bán chạy nhất"
      subtitle="Theo số lượng khách đã đặt mua"
      action={
        <div className="flex rounded-lg bg-surface-muted p-0.5" role="group" aria-label="Khoảng thời gian">
          {BEST_SELLER_DAYS.map((o) => (
            <button
              key={o.days}
              onClick={() => setDays(o.days)}
              aria-pressed={days === o.days}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
                days === o.days ? "bg-surface text-foreground shadow-sm" : "text-muted hover:text-foreground"
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
      }
    >
      {!data ? (
        <RailSkeleton />
      ) : data.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border py-10 text-center text-sm text-muted">Chưa có dữ liệu trong khoảng này.</p>
      ) : (
        <div className={loading ? "opacity-60" : ""}>
          <ProductRail items={data.map((b) => ({ product: b.product, soldQuantity: b.soldQuantity }))} />
        </div>
      )}
    </RecSection>
  );
}

// ---- category page ---------------------------------------------------------

export function CategoryBestSellers({ categoryId, categoryName }: { categoryId: string; categoryName?: string }) {
  const { data } = useAsync(`rec:best-cat:${categoryId}`, () => recommendApi.bestSellers({ categoryId, days: 30, limit: 8 }));
  if (!data || data.length === 0) return null;
  return (
    <RecSection
      className="mb-8 rounded-2xl border border-border bg-surface p-5"
      title={<span className="text-lg">Bán chạy{categoryName ? ` trong ${categoryName}` : ""}</span>}
      subtitle="30 ngày qua"
    >
      <ProductRail items={data.map((b) => ({ product: b.product, soldQuantity: b.soldQuantity }))} />
    </RecSection>
  );
}

// ---- product page ----------------------------------------------------------

export function RelatedProducts({ productId }: { productId: number }) {
  const { data } = useAsync(`rec:related:${productId}`, () => recommendApi.related(productId, 8));
  if (!data || data.length === 0) return null;
  return (
    <RecSection className="mt-10" title={<span className="text-xl">Sản phẩm tương tự</span>} subtitle="Cùng loại, tầm giá gần nhất">
      <ProductRail items={data.map((product) => ({ product }))} />
    </RecSection>
  );
}

const COMBO_MAX = 3;

/** "Thường được mua cùng" combo: current product + suggestions, add the selection in one click. */
export function BoughtTogether({ product }: { product: Product }) {
  const { data } = useAsync(`rec:together:${product.id}`, () => recommendApi.boughtTogether(product.id, 6));
  const suggestions = (data ?? []).slice(0, COMBO_MAX);
  const currentBuyable = product.status !== "OUT_OF_STOCK";
  const [unchecked, setUnchecked] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const { status } = useAuth();
  const { add } = useCart();
  const router = useRouter();
  const pathname = usePathname();

  if (suggestions.length === 0) return null;

  const all = [...(currentBuyable ? [product] : []), ...suggestions];
  const selected = all.filter((p) => !unchecked.has(p.id));
  const total = selected.reduce((s, p) => s + p.finalPrice, 0);

  const toggle = (id: number) =>
    setUnchecked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  async function addAll() {
    if (status !== "authenticated") return router.push(`/login?next=${encodeURIComponent(pathname)}`);
    setBusy(true);
    setMsg(null);
    let ok = 0;
    const failed: string[] = [];
    for (const p of selected) {
      try {
        await add(p.id, 1);
        ok++;
      } catch {
        failed.push(p.productName);
      }
    }
    setBusy(false);
    setMsg(
      failed.length === 0
        ? { ok: true, text: `Đã thêm ${ok} sản phẩm vào giỏ hàng.` }
        : { ok: false, text: `Đã thêm ${ok} sản phẩm. Không thêm được: ${failed.join(", ")}.` },
    );
  }

  return (
    <section className="mt-10 rounded-2xl border border-border bg-surface p-5 md:p-6">
      <h2 className="text-xl font-bold">Thường được mua cùng</h2>
      <p className="mb-5 text-sm text-muted">Khách mua sản phẩm này thường mua kèm</p>
      <div className="flex flex-col gap-6 lg:flex-row lg:items-center">
        <ul className="flex flex-1 flex-wrap items-stretch gap-3">
          {all.map((p, i) => {
            const checked = !unchecked.has(p.id);
            const isCurrent = p.id === product.id;
            return (
              <li key={p.id} className="flex items-center gap-3">
                {i > 0 && (
                  <span className="text-xl font-bold text-muted" aria-hidden>
                    +
                  </span>
                )}
                <label
                  className={`relative flex w-40 cursor-pointer flex-col rounded-xl border-2 p-3 transition ${
                    checked ? "border-primary bg-primary/5" : "border-border opacity-60 hover:opacity-100"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggle(p.id)}
                    className="absolute left-2 top-2 h-4 w-4 accent-primary"
                    aria-label={`Chọn ${p.productName}`}
                  />
                  <RemoteImage src={p.thumbnail} alt={p.productName} className="mx-auto aspect-square w-24 rounded bg-white" />
                  {isCurrent ? (
                    <span className="mt-2 line-clamp-2 text-xs font-semibold">
                      <span className="text-primary">Sản phẩm này:</span> {p.productName}
                    </span>
                  ) : (
                    <Link href={`/products/${p.slug}`} className="mt-2 line-clamp-2 text-xs font-semibold hover:text-primary">
                      {p.productName}
                    </Link>
                  )}
                  <span className="mt-auto pt-1 text-sm font-bold text-primary tabular-nums">{formatPrice(p.finalPrice)}</span>
                </label>
              </li>
            );
          })}
        </ul>
        <div className="shrink-0 rounded-xl bg-surface-muted p-5 lg:w-64">
          <p className="text-sm text-muted">Tổng {selected.length} sản phẩm</p>
          <p className="text-2xl font-extrabold text-primary tabular-nums">{formatPrice(total)}</p>
          <Button onClick={addAll} loading={busy} disabled={selected.length === 0} className="mt-3 w-full">
            Thêm {selected.length > 0 ? `${selected.length} sản phẩm` : ""} vào giỏ
          </Button>
          {msg && (
            <div className="mt-3">
              {msg.ok ? (
                <p className="text-sm text-success">
                  {msg.text}{" "}
                  <Link href="/cart" className="font-semibold underline">
                    Xem giỏ
                  </Link>
                </p>
              ) : (
                <Alert>{msg.text}</Alert>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
