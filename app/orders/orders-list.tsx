"use client";

import Link from "next/link";
import { useState } from "react";
import { formatPrice } from "@/lib/catalog";
import { formatDateTime, orderApi } from "@/lib/shop";
import { useAsync } from "@/lib/use-async";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/order-ui";
import { Alert, EmptyState, Pagination, RemoteImage } from "@/components/ui";

export function OrdersList() {
  const [page, setPage] = useState(0);
  const { data, error, loading } = useAsync(`my-orders:${page}`, () => orderApi.mine(page));

  return (
    <>
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-tight">Đơn hàng của tôi</h1>
        <Link href="/returns" className="text-sm font-semibold text-primary hover:underline">
          Đổi trả & bảo hành →
        </Link>
      </div>
      {error && <Alert>{error}</Alert>}
      {!data && loading && (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-surface-muted" />
          ))}
        </div>
      )}
      {data && data.content.length === 0 && (
        <EmptyState>
          Bạn chưa có đơn hàng nào.{" "}
          <Link href="/products" className="font-semibold text-primary hover:underline">
            Mua sắm ngay
          </Link>
        </EmptyState>
      )}
      <ul className={`space-y-3 ${loading ? "opacity-60" : ""}`}>
        {data?.content.map((o) => (
          <li key={o.id}>
            <Link
              href={`/orders/${o.id}`}
              className="block rounded-2xl border border-border bg-surface p-5 transition hover:border-primary/40 hover:shadow-md"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold">Đơn {o.code}</p>
                  <p className="text-sm text-muted">{formatDateTime(o.createdAt)}</p>
                  {o.shipment && (
                    <p className="text-sm text-muted">
                      {o.shipment.carrierName}: <span className="font-mono font-medium text-foreground">{o.shipment.trackingCode}</span>
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {/* PENDING is ambiguous (COD vs online) — only show clear states. */}
                  {o.paymentStatus && ["PAID", "FAILED", "REFUND_PENDING", "REFUNDED"].includes(o.paymentStatus) && (
                    <PaymentStatusBadge status={o.paymentStatus} />
                  )}
                  <OrderStatusBadge status={o.status} />
                </div>
              </div>
              {o.items.length > 0 && (
                <div className="mt-3 flex items-center gap-2">
                  {o.items.slice(0, 4).map((it, i) => (
                    <RemoteImage key={i} src={it.thumbnail} alt={it.productName} className="h-12 w-12 rounded-lg border border-border bg-white" />
                  ))}
                  <p className="ml-1 line-clamp-1 flex-1 text-sm text-muted">
                    {o.items.map((it) => it.productName).join(", ")}
                  </p>
                </div>
              )}
              <div className="mt-3 flex items-center justify-between border-t border-border pt-3 text-sm">
                <span className="text-muted">{o.itemCount ? `${o.itemCount} sản phẩm` : ""}</span>
                <span>
                  Tổng: <b className="text-base text-primary tabular-nums">{formatPrice(o.total)}</b>
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-6">
        <Pagination page={page} totalPages={data?.totalPages ?? 0} onChange={setPage} />
      </div>
    </>
  );
}
