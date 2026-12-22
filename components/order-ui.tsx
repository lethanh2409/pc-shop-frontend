"use client";

import Link from "next/link";
import { useState } from "react";
import type { ReactNode } from "react";
import { formatPrice } from "@/lib/catalog";
import { formatDateTime, ORDER_FLOW, ORDER_STATUS, PAYMENT_METHOD, PAYMENT_STATUS } from "@/lib/shop";
import type { Order, OrderItem, OrderStatus, Shipment } from "@/lib/shop";
import { RemoteImage } from "./ui";

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const meta = ORDER_STATUS[status] ?? { label: status, className: "bg-muted/15 text-muted" };
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${meta.className}`}>
      {meta.label}
    </span>
  );
}

export function PaymentStatusBadge({ status }: { status: string }) {
  const meta = PAYMENT_STATUS[status] ?? { label: status, className: "bg-muted/15 text-muted" };
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${meta.className}`}>
      {meta.label}
    </span>
  );
}

/** Horizontal NEW → CONFIRMED → SHIPPING → COMPLETED tracker. */
export function OrderProgress({ order }: { order: Order }) {
  if (order.status === "CANCELLED") {
    const at = [...order.history].reverse().find((h) => h.status === "CANCELLED");
    return (
      <div className="rounded-xl border border-border bg-surface-muted/60 px-5 py-4 text-sm">
        <p className="font-semibold">Đơn hàng đã bị huỷ</p>
        {at && (
          <p className="mt-0.5 text-muted">
            {formatDateTime(at.createdAt)}
            {at.note ? ` · Lý do: ${at.note}` : ""}
          </p>
        )}
      </div>
    );
  }
  const current = ORDER_FLOW.indexOf(order.status);
  return (
    <ol className="grid grid-cols-4">
      {ORDER_FLOW.map((s, i) => {
        const done = i <= current;
        const when = order.history.find((h) => h.status === s)?.createdAt;
        return (
          <li key={s} className="relative flex flex-col items-center text-center">
            {i > 0 && (
              <span
                aria-hidden
                className={`absolute right-1/2 top-4 h-0.5 w-full -translate-y-1/2 ${i <= current ? "bg-primary" : "bg-border"}`}
              />
            )}
            <span
              className={`relative z-10 grid h-8 w-8 place-items-center rounded-full text-sm font-bold ${
                done ? "bg-primary text-primary-foreground" : "border-2 border-border bg-surface text-muted"
              }`}
            >
              {done ? "✓" : i + 1}
            </span>
            <span className={`mt-2 text-xs font-semibold sm:text-sm ${done ? "" : "text-muted"}`}>{ORDER_STATUS[s].label}</span>
            {when && <span className="text-[11px] text-muted">{formatDateTime(when)}</span>}
          </li>
        );
      })}
    </ol>
  );
}

export function OrderItems({
  order,
  linkProducts,
  renderAction,
}: {
  order: Order;
  linkProducts?: boolean;
  /** Extra controls under an item (e.g. review button). */
  renderAction?: (item: OrderItem) => ReactNode;
}) {
  return (
    <ul className="divide-y divide-border">
      {order.items.map((it, idx) => {
        const name =
          linkProducts && it.slug ? (
            <Link href={`/products/${it.slug}`} className="hover:text-primary">
              {it.productName}
            </Link>
          ) : (
            it.productName
          );
        return (
          // A flash-sale line can be split in two (sale + regular price) for the same product.
          <li key={`${it.productId ?? "x"}-${idx}`} className="flex gap-4 py-3">
            <RemoteImage src={it.thumbnail} alt={it.productName} className="h-16 w-16 shrink-0 rounded-lg border border-border bg-white" />
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 font-medium">
                {name}
                {it.flashSale && (
                  <span className="ml-2 whitespace-nowrap rounded bg-primary/10 px-1.5 py-0.5 align-middle text-[11px] font-bold text-primary">
                    ⚡ Flash sale
                  </span>
                )}
              </p>
              <p className="text-sm text-muted">
                {formatPrice(it.unitPrice)} × {it.quantity}
                {it.sku ? ` · SKU ${it.sku}` : ""}
              </p>
              {renderAction?.(it)}
            </div>
            <p className="whitespace-nowrap font-semibold tabular-nums">{formatPrice(it.lineTotal)}</p>
          </li>
        );
      })}
    </ul>
  );
}

export function OrderTotals({ order }: { order: Order }) {
  return (
    <dl className="space-y-2 text-sm">
      <Row label="Tạm tính" value={formatPrice(order.subtotal)} />
      {order.discountAmount > 0 && (
        <Row label={`Giảm giá${order.couponCode ? ` (${order.couponCode})` : ""}`} value={`−${formatPrice(order.discountAmount)}`} />
      )}
      <Row label="Phí vận chuyển" value={order.shippingFee ? formatPrice(order.shippingFee) : "Miễn phí"} />
      <div className="flex items-baseline justify-between border-t border-border pt-3">
        <dt className="font-semibold">Tổng cộng</dt>
        <dd className="text-xl font-extrabold text-primary tabular-nums">{formatPrice(order.total)}</dd>
      </div>
    </dl>
  );
}

export function ShippingInfo({ order }: { order: Order }) {
  return (
    <dl className="space-y-2 text-sm">
      <Row label="Người nhận" value={order.receiverName ?? "—"} />
      <Row label="Điện thoại" value={order.phone ?? "—"} />
      <Row label="Địa chỉ" value={order.address ?? "—"} />
      {order.note && <Row label="Ghi chú" value={order.note} />}
      <Row label="Thanh toán" value={PAYMENT_METHOD[order.paymentMethod ?? ""] ?? order.paymentMethod ?? "—"} />
      {order.paymentStatus && (
        <div className="flex justify-between gap-4">
          <dt className="shrink-0 text-muted">Trạng thái TT</dt>
          <dd>
            <PaymentStatusBadge status={order.paymentStatus} />
          </dd>
        </div>
      )}
      {order.shipment && (
        <div className="border-t border-border pt-3">
          <ShipmentInfo shipment={order.shipment} />
        </div>
      )}
    </dl>
  );
}

/** Carrier, code and tracking link. The code always shows: some carriers make the customer type it. */
export function ShipmentInfo({ shipment: s }: { shipment: Shipment }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="text-sm">
      <p className="text-muted">Vận đơn · {s.carrierName}</p>
      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="break-all font-mono font-semibold">{s.trackingCode}</span>
        <button
          type="button"
          onClick={() =>
            navigator.clipboard?.writeText(s.trackingCode).then(
              () => {
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              },
              () => {},
            )
          }
          className="text-xs font-semibold text-muted hover:text-foreground"
        >
          {copied ? "Đã chép" : "Chép mã"}
        </button>
        {s.trackingUrl && /^https?:\/\//i.test(s.trackingUrl) && (
          <a href={s.trackingUrl} target="_blank" rel="noreferrer" className="text-xs font-semibold text-primary hover:underline">
            Tra cứu đơn ↗
          </a>
        )}
      </div>
    </div>
  );
}

export function OrderHistoryList({ order }: { order: Order }) {
  if (!order.history.length) return <p className="text-sm text-muted">Chưa có lịch sử.</p>;
  return (
    <ol className="relative space-y-4 border-l-2 border-border pl-5">
      {[...order.history].reverse().map((h, i) => (
        <li key={i} className="relative">
          <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 border-surface bg-primary" />
          <div className="flex flex-wrap items-center gap-2">
            <OrderStatusBadge status={h.status} />
            <span className="text-xs text-muted">{formatDateTime(h.createdAt)}</span>
          </div>
          {(h.note || h.changedBy) && (
            <p className="mt-1 text-sm text-muted">
              {h.note}
              {h.changedBy ? `${h.note ? " · " : ""}bởi ${h.changedBy}` : ""}
            </p>
          )}
        </li>
      ))}
    </ol>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="shrink-0 text-muted">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  );
}
