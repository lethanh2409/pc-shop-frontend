"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { formatPrice } from "@/lib/catalog";
import { flashSaleApi, formatShopTime, parseShopTime, shopTimeParts, splitDuration } from "@/lib/flash-sale";
import type { FlashSale, FlashSaleItem, ProductFlash } from "@/lib/flash-sale";
import { useAsync } from "@/lib/use-async";
import { RemoteImage } from "./ui";

/** Current time, ticking every second. */
export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

const pad = (x: number) => String(x).padStart(2, "0");

/** HH:MM:SS boxes counting down to `target` (shop-local time string). Calls onDone once at zero. */
export function Countdown({
  target,
  onDone,
  tone = "dark",
  size = "md",
}: {
  target: string;
  onDone?: () => void;
  tone?: "dark" | "light";
  size?: "sm" | "md";
}) {
  const now = useNow();
  const ms = parseShopTime(target) - now;
  const done = useRef(false);

  // A new target (e.g. upcoming → running) re-arms the callback.
  useEffect(() => {
    done.current = false;
  }, [target]);

  useEffect(() => {
    if (ms <= 0 && !done.current) {
      done.current = true;
      onDone?.();
    }
  }, [ms, onDone]);

  const { d, h, m, s } = splitDuration(ms);
  const box = `${size === "sm" ? "min-w-6 px-1 py-0.5 text-xs" : "min-w-8 px-1.5 py-1 text-sm"} rounded font-bold tabular-nums ${
    tone === "dark" ? "bg-ink text-white" : "bg-white text-primary"
  }`;
  const parts = d > 0 ? [`${d}n`, pad(h), pad(m), pad(s)] : [pad(h), pad(m), pad(s)];
  return (
    // The server renders a few ms earlier than the browser hydrates, so the
    // digits can differ by a second: expected, not a hydration bug.
    <span className="inline-flex items-center gap-1" role="timer" suppressHydrationWarning aria-label={`Còn ${d ? `${d} ngày ` : ""}${h} giờ ${m} phút ${s} giây`}>
      {parts.map((p, i) => (
        <span key={i} className="inline-flex items-center gap-1">
          {i > 0 && <span className={`font-bold ${tone === "dark" ? "text-foreground" : "text-white"}`}>:</span>}
          <span className={`${box} text-center`} suppressHydrationWarning>
            {p}
          </span>
        </span>
      ))}
    </span>
  );
}

/** Sold / limit progress, with the "Hết suất" state. */
export function FlashProgress({ sold, limit, upcoming }: { sold: number; limit: number; upcoming?: boolean }) {
  const remaining = Math.max(0, limit - sold);
  const pct = limit ? Math.min(100, Math.round((sold / limit) * 100)) : 0;
  const label = upcoming ? `${limit} suất` : remaining === 0 ? "Hết suất" : sold === 0 ? "Vừa mở bán" : `Đã bán ${sold}/${limit}`;
  return (
    <div className="relative h-5 overflow-hidden rounded-full bg-primary/15" title={`Đã bán ${sold}/${limit} suất`}>
      {!upcoming && <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(pct, sold > 0 ? 8 : 0)}%` }} />}
      <span
        className={`absolute inset-0 grid place-items-center text-[11px] font-bold uppercase ${
          !upcoming && pct > 55 ? "text-white" : "text-primary"
        }`}
      >
        {label}
      </span>
    </div>
  );
}

export function FlashSaleCard({ item, upcoming }: { item: FlashSaleItem; upcoming?: boolean }) {
  const p = item.product;
  const soldOut = !upcoming && item.remainingQuantity <= 0;
  return (
    <Link
      href={`/products/${p.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-xl border border-border bg-surface transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg"
    >
      <div className="relative bg-white p-4">
        <RemoteImage
          sizes="(min-width: 1280px) 256px, (min-width: 640px) 30vw, 45vw"
          src={p.thumbnail}
          alt={p.productName}
          className={`aspect-square w-full transition group-hover:scale-105 ${soldOut ? "opacity-50" : ""}`}
        />
        {item.discountPercent > 0 && (
          <span className="absolute left-2 top-2 rounded-md bg-primary px-2 py-0.5 text-xs font-bold text-primary-foreground">
            -{item.discountPercent}%
          </span>
        )}
        {item.perUserLimit !== null && (
          <span className="absolute bottom-2 left-2 rounded-md bg-ink/80 px-2 py-0.5 text-[11px] font-semibold text-white">
            Tối đa {item.perUserLimit}/khách
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 border-t border-border p-3.5">
        <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-semibold leading-5 group-hover:text-primary">{p.productName}</h3>
        <div className="mt-auto space-y-2 pt-2">
          <div>
            <p className="text-lg font-bold text-primary tabular-nums">{formatPrice(item.salePrice)}</p>
            <p className="text-xs text-muted line-through tabular-nums">{formatPrice(item.regularPrice)}</p>
          </div>
          <FlashProgress sold={item.soldQuantity} limit={item.quantityLimit} upcoming={upcoming} />
        </div>
      </div>
    </Link>
  );
}

function FlashTitle({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 font-extrabold uppercase italic tracking-tight ${className}`}>
      <span aria-hidden>⚡</span> Flash Sale
    </span>
  );
}

/** Home section: the running sale (or the next one), with countdown and a scrolling row. */
export function FlashSaleSection() {
  const { data, error, reload } = useAsync("flash:storefront", () => flashSaleApi.storefront());
  if (error || !data) return null; // optional section; no skeleton jump on home
  const sale = data.find((s) => s.state === "RUNNING" && s.items.length) ?? data.find((s) => s.items.length);
  if (!sale) return null;
  const running = sale.state === "RUNNING";

  return (
    <section className="overflow-hidden rounded-2xl bg-gradient-to-br from-primary to-rose-700 p-4 text-white sm:p-6">
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <FlashTitle className="text-2xl" />
        <span className="text-sm text-white/80">{running ? "Kết thúc sau" : `Bắt đầu ${formatShopTime(sale.startsAt)} · còn`}</span>
        <Countdown target={running ? sale.endsAt : sale.startsAt} onDone={reload} tone="light" />
        <Link href="/flash-sale" className="ml-auto text-sm font-semibold text-white hover:underline">
          Xem tất cả →
        </Link>
      </div>
      <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 text-foreground [scrollbar-width:thin] sm:-mx-6 sm:px-6">
        {sale.items.map((it) => (
          <div key={it.id} className="w-[46%] shrink-0 snap-start sm:w-[31%] lg:w-[23%] xl:w-[19%]">
            <FlashSaleCard item={it} upcoming={!running} />
          </div>
        ))}
      </div>
    </section>
  );
}

/** Price box on the product page when the product is in a flash sale. */
export function ProductFlashBox({ flash, regularPrice, onChange }: { flash: ProductFlash; regularPrice: number; onChange?: () => void }) {
  const now = useNow();
  const startsAt = parseShopTime(flash.startsAt);
  const endsAt = parseShopTime(flash.endsAt);
  const upcoming = flash.state === "UPCOMING" || (!Number.isNaN(startsAt) && startsAt > now);
  const regular = flash.regularPrice ?? regularPrice;
  const pct = flash.discountPercent ?? (regular ? Math.round((1 - flash.salePrice / regular) * 100) : 0);
  const soldOut = !upcoming && flash.remainingQuantity !== undefined && flash.remainingQuantity <= 0;
  const target = upcoming ? flash.startsAt : flash.endsAt;
  if (!upcoming && !Number.isNaN(endsAt) && endsAt <= now) return null;

  return (
    <div className="mt-5 overflow-hidden rounded-xl border border-primary/30">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 bg-gradient-to-r from-primary to-rose-700 px-4 py-2.5 text-white">
        <FlashTitle className="text-lg" />
        {target && (
          <span className="ml-auto flex items-center gap-2 text-xs">
            {upcoming ? "Bắt đầu sau" : "Kết thúc sau"}
            <Countdown target={target} onDone={onChange} tone="light" size="sm" />
          </span>
        )}
      </div>
      <div className="space-y-3 bg-primary/5 p-4">
        <div className="flex flex-wrap items-baseline gap-3">
          <span className={`text-3xl font-extrabold tabular-nums ${soldOut ? "text-muted line-through" : "text-primary"}`}>
            {formatPrice(flash.salePrice)}
          </span>
          {!soldOut && <span className="text-lg text-muted line-through tabular-nums">{formatPrice(regular)}</span>}
          {pct > 0 && !soldOut && <span className="rounded-md bg-primary px-2 py-0.5 text-sm font-bold text-primary-foreground">-{pct}%</span>}
        </div>
        {flash.quantityLimit !== undefined && (
          <div className="max-w-xs">
            <FlashProgress sold={flash.soldQuantity ?? 0} limit={flash.quantityLimit} upcoming={upcoming} />
          </div>
        )}
        <p className="text-xs text-muted">
          {upcoming
            ? `Giá flash sale áp dụng từ ${formatShopTime(flash.startsAt)}.`
            : soldOut
              ? `Đã hết suất giá flash sale — sản phẩm vẫn bán với giá ${formatPrice(regular)}.`
              : `Giá flash sale áp dụng khi đặt hàng${flash.perUserLimit ? `, tối đa ${flash.perUserLimit} sản phẩm/khách` : ""}; vượt số suất sẽ tính giá thường.`}
        </p>
      </div>
    </div>
  );
}

/** Full storefront listing with one tab per time slot. */
export function FlashSalePage() {
  const { data, error, reload } = useAsync("flash:storefront", () => flashSaleApi.storefront());
  const [chosen, setChosen] = useState<number | null>(null);

  if (error) return <p className="py-16 text-center text-muted">{error}</p>;
  if (!data) {
    return (
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {Array.from({ length: 10 }, (_, i) => (
          <div key={i} className="h-80 animate-pulse rounded-xl bg-surface-muted" />
        ))}
      </div>
    );
  }
  if (data.length === 0) {
    return (
      <div className="py-20 text-center">
        <p className="text-5xl" aria-hidden>
          ⚡
        </p>
        <p className="mt-3 text-lg font-semibold">Hiện chưa có chương trình flash sale nào</p>
        <p className="text-muted">Quay lại sau để săn deal giá sốc nhé!</p>
        <Link href="/products" className="mt-5 inline-block font-semibold text-primary hover:underline">
          Xem tất cả sản phẩm →
        </Link>
      </div>
    );
  }

  const sale: FlashSale = data.find((s) => s.id === chosen) ?? data[0];
  const running = sale.state === "RUNNING";

  return (
    <>
      <div className="-mx-4 mb-6 flex gap-2 overflow-x-auto px-4 pb-1" role="tablist" aria-label="Khung giờ flash sale">
        {data.map((s) => {
          const active = s.id === sale.id;
          const start = shopTimeParts(s.startsAt);
          return (
            <button
              key={s.id}
              role="tab"
              aria-selected={active}
              onClick={() => setChosen(s.id)}
              className={`shrink-0 rounded-xl border-2 px-4 py-2.5 text-left transition ${
                active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface hover:border-primary/40"
              }`}
            >
              <p className="text-base font-bold tabular-nums">
                {start.time} <span className={`text-xs font-medium ${active ? "text-white/85" : "text-muted"}`}>{start.date}</span>
              </p>
              <p className={`text-xs ${active ? "text-white/85" : "text-muted"}`}>{s.state === "RUNNING" ? "Đang diễn ra" : "Sắp diễn ra"}</p>
            </button>
          );
        })}
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-border bg-surface p-4">
        <div className="min-w-0">
          <h2 className="text-lg font-bold">{sale.name}</h2>
          <p className="text-sm text-muted">
            {formatShopTime(sale.startsAt)} – {formatShopTime(sale.endsAt)}
            {sale.description ? ` · ${sale.description}` : ""}
          </p>
        </div>
        <span className="ml-auto flex items-center gap-2 text-sm">
          <span className="text-muted">{running ? "Kết thúc sau" : "Bắt đầu sau"}</span>
          <Countdown key={sale.id} target={running ? sale.endsAt : sale.startsAt} onDone={reload} />
        </span>
      </div>

      {!running && (
        <p className="mb-4 rounded-lg bg-blue-500/10 px-4 py-2.5 text-sm text-blue-700 dark:text-blue-300">
          Chương trình chưa bắt đầu — giá flash sale chỉ áp dụng khi đơn được đặt trong khung giờ diễn ra.
        </p>
      )}

      {sale.items.length === 0 ? (
        <p className="py-16 text-center text-muted">Chương trình chưa có sản phẩm.</p>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {sale.items.map((it) => (
            <FlashSaleCard key={it.id} item={it} upcoming={!running} />
          ))}
        </div>
      )}
    </>
  );
}
