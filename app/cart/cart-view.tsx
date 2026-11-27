"use client";

import Link from "next/link";
import { useState } from "react";
import { useCart } from "@/lib/cart-context";
import { formatPrice } from "@/lib/catalog";
import { estimateShipping, FREE_SHIP_THRESHOLD, MAX_LINE_QTY } from "@/lib/shop";
import type { CartItem } from "@/lib/shop";
import { Alert, RemoteImage, Spinner } from "@/components/ui";
import { QuantityStepper } from "@/components/quantity-stepper";

export function CartView() {
  const { cart, loading, update, remove, clear } = useCart();
  const [busy, setBusy] = useState<number | "clear" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(key: number | "clear", fn: () => Promise<unknown>) {
    setBusy(key);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  if (loading || !cart) {
    return (
      <div className="grid min-h-[40vh] place-items-center text-muted">
        <Spinner className="h-6 w-6" />
      </div>
    );
  }

  if (cart.items.length === 0) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-surface-muted text-muted">
          <svg viewBox="0 0 24 24" className="h-10 w-10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h9.2a1 1 0 0 0 1-.8L20 8H6.2" />
            <circle cx="9.5" cy="20" r="1.3" />
            <circle cx="17" cy="20" r="1.3" />
          </svg>
        </div>
        <h1 className="mt-5 text-xl font-bold">Giỏ hàng đang trống</h1>
        <p className="mt-1 text-muted">Hãy chọn vài linh kiện cho cỗ máy của bạn nhé.</p>
        <Link
          href="/products"
          className="mt-6 inline-flex h-11 items-center rounded-lg bg-primary px-6 font-semibold text-primary-foreground hover:bg-primary-hover"
        >
          Tiếp tục mua sắm
        </Link>
      </div>
    );
  }

  const shipping = estimateShipping(cart.subtotal);
  const missing = FREE_SHIP_THRESHOLD - cart.subtotal;

  return (
    <>
      <div className="mb-5 flex items-end justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">
          Giỏ hàng <span className="text-muted">({cart.totalQuantity})</span>
        </h1>
        <button
          onClick={() => confirm("Xoá toàn bộ giỏ hàng?") && run("clear", clear)}
          disabled={busy !== null}
          className="text-sm font-medium text-muted hover:text-danger disabled:opacity-50"
        >
          Xoá tất cả
        </button>
      </div>

      {error && (
        <div className="mb-4">
          <Alert>{error}</Alert>
        </div>
      )}
      {cart.hasUnavailableItems && (
        <div className="mb-4">
          <Alert>Một số sản phẩm đã ngừng bán hoặc không đủ hàng. Vui lòng điều chỉnh trước khi đặt hàng.</Alert>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <ul className="divide-y divide-border rounded-2xl border border-border bg-surface lg:col-span-2">
          {cart.items.map((it) => (
            <CartRow
              key={it.productId}
              item={it}
              busy={busy === it.productId}
              disabled={busy !== null}
              onQty={(q) => run(it.productId, () => update(it.productId, q))}
              onRemove={() => run(it.productId, () => remove(it.productId))}
            />
          ))}
        </ul>

        <aside className="h-fit space-y-4 rounded-2xl border border-border bg-surface p-5 lg:sticky lg:top-28">
          <h2 className="font-semibold">Tóm tắt đơn hàng</h2>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted">Tạm tính</dt>
              <dd className="font-medium tabular-nums">{formatPrice(cart.subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Phí vận chuyển (dự kiến)</dt>
              <dd className="font-medium tabular-nums">{shipping ? formatPrice(shipping) : "Miễn phí"}</dd>
            </div>
            <div className="flex items-baseline justify-between border-t border-border pt-3">
              <dt className="font-semibold">Tổng cộng</dt>
              <dd className="text-xl font-extrabold text-primary tabular-nums">{formatPrice(cart.subtotal + shipping)}</dd>
            </div>
          </dl>
          {missing > 0 && (
            <p className="rounded-lg bg-surface-muted px-3 py-2 text-xs text-muted">
              Mua thêm <b className="text-foreground">{formatPrice(missing)}</b> để được miễn phí vận chuyển.
            </p>
          )}
          {cart.hasUnavailableItems ? (
            <span className="flex h-12 w-full cursor-not-allowed items-center justify-center rounded-lg bg-primary/50 font-bold text-primary-foreground">
              Tiến hành đặt hàng
            </span>
          ) : (
            <Link
              href="/checkout"
              className="flex h-12 w-full items-center justify-center rounded-lg bg-primary font-bold text-primary-foreground transition hover:bg-primary-hover"
            >
              Tiến hành đặt hàng
            </Link>
          )}
          <Link href="/products" className="block text-center text-sm font-medium text-primary hover:underline">
            ← Tiếp tục mua sắm
          </Link>
        </aside>
      </div>
    </>
  );
}

function CartRow({
  item: it,
  busy,
  disabled,
  onQty,
  onRemove,
}: {
  item: CartItem;
  busy: boolean;
  disabled: boolean;
  onQty: (q: number) => void;
  onRemove: () => void;
}) {
  const max = Math.min(MAX_LINE_QTY, Math.max(it.availableQuantity ?? MAX_LINE_QTY, it.quantity));
  const name = it.slug ? (
    <Link href={`/products/${it.slug}`} className="hover:text-primary">
      {it.productName}
    </Link>
  ) : (
    it.productName
  );
  return (
    <li className={`flex gap-4 p-4 ${busy ? "opacity-60" : ""}`}>
      <RemoteImage
        src={it.thumbnail}
        alt={it.productName}
        className={`h-20 w-20 shrink-0 rounded-lg border border-border bg-white ${it.available ? "" : "opacity-50"}`}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 font-semibold">{name}</p>
          <p className="text-sm">
            <span className="font-semibold text-primary tabular-nums">{formatPrice(it.unitPrice)}</span>
            {it.originalPrice && <span className="ml-2 text-muted line-through tabular-nums">{formatPrice(it.originalPrice)}</span>}
          </p>
          {it.flashSale && (
            <p className="mt-1 inline-flex flex-wrap items-center gap-1.5 rounded-md bg-primary/10 px-2 py-1 text-xs text-primary">
              <b>⚡ Flash sale {formatPrice(it.flashSale.salePrice)}</b>
              {it.flashSaleQuantity != null && it.flashSaleQuantity < it.quantity
                ? `· áp dụng cho ${it.flashSaleQuantity}/${it.quantity} sản phẩm, phần còn lại tính giá thường`
                : it.flashSale.perUserLimit
                  ? `· tối đa ${it.flashSale.perUserLimit}/khách`
                  : ""}
            </p>
          )}
          {!it.available && (
            <p className="mt-1 text-sm font-medium text-danger">
              {it.availableQuantity && it.availableQuantity > 0
                ? `Chỉ còn ${it.availableQuantity} sản phẩm, vui lòng giảm số lượng`
                : "Sản phẩm tạm hết hàng hoặc ngừng bán"}
            </p>
          )}
        </div>
        <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
          <QuantityStepper value={it.quantity} min={1} max={max} onChange={onQty} disabled={disabled} />
          <p className="font-bold tabular-nums">{formatPrice(it.lineTotal)}</p>
          <button onClick={onRemove} disabled={disabled} className="text-xs font-medium text-muted hover:text-danger disabled:opacity-50">
            Xoá
          </button>
        </div>
      </div>
    </li>
  );
}
