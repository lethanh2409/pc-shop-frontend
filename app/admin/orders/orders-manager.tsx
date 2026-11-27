"use client";

import Link from "next/link";
import { useState } from "react";
import { formatPrice } from "@/lib/catalog";
import { formatDateTime, ORDER_STATUS, orderApi } from "@/lib/shop";
import type { OrderStatus } from "@/lib/shop";
import { useAsync } from "@/lib/use-async";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/order-ui";
import { Alert, EmptyState, Pagination } from "@/components/ui";
import { PageHeader } from "../admin-shell";
import { Table, Td, Th } from "../table";

const TABS: ("" | OrderStatus)[] = ["", "NEW", "CONFIRMED", "SHIPPING", "COMPLETED", "CANCELLED"];

export function OrdersManager() {
  const [status, setStatus] = useState<"" | OrderStatus>("");
  const [page, setPage] = useState(0);
  const { data, error, loading } = useAsync(`admin-orders:${status}:${page}`, () =>
    orderApi.searchAdmin(status, page),
  );

  return (
    <>
      <PageHeader title="Đơn hàng" subtitle={data ? `${data.totalElements} đơn` : undefined} />

      <div className="mb-4 flex gap-1 overflow-x-auto rounded-xl border border-border bg-surface p-1">
        {TABS.map((s) => (
          <button
            key={s || "all"}
            onClick={() => {
              setStatus(s);
              setPage(0);
            }}
            className={`shrink-0 rounded-lg px-4 py-2 text-sm font-medium transition ${
              status === s ? "bg-primary text-primary-foreground" : "text-muted hover:bg-surface-muted hover:text-foreground"
            }`}
          >
            {s ? ORDER_STATUS[s].label : "Tất cả"}
          </button>
        ))}
      </div>

      {error && <Alert>{error}</Alert>}
      {data && data.content.length === 0 ? (
        <EmptyState>Không có đơn hàng nào.</EmptyState>
      ) : (
        <Table loading={loading && !data}>
          <thead>
            <tr>
              <Th>Mã đơn</Th>
              <Th>Khách hàng</Th>
              <Th>Ngày đặt</Th>
              <Th className="text-right">Tổng tiền</Th>
              <Th>Thanh toán</Th>
              <Th>Trạng thái</Th>
              <Th />
            </tr>
          </thead>
          <tbody className={loading ? "opacity-60" : ""}>
            {data?.content.map((o) => (
              <tr key={o.id} className="hover:bg-surface-muted/40">
                <Td>
                  <Link href={`/admin/orders/${o.id}`} className="font-semibold hover:text-primary">
                    {o.code}
                  </Link>
                </Td>
                <Td>
                  <p className="font-medium">{o.receiverName ?? o.customer ?? "—"}</p>
                  <p className="text-xs text-muted">
                    {o.phone}
                    {o.customer && o.receiverName ? ` · @${o.customer}` : ""}
                  </p>
                </Td>
                <Td className="whitespace-nowrap text-muted">{formatDateTime(o.createdAt)}</Td>
                <Td className="whitespace-nowrap text-right font-semibold tabular-nums">{formatPrice(o.total)}</Td>
                <Td>
                  {o.paymentMethod && <p className="mb-1 text-xs font-semibold">{o.paymentMethod}</p>}
                  {o.paymentStatus ? <PaymentStatusBadge status={o.paymentStatus} /> : "—"}
                </Td>
                <Td>
                  <OrderStatusBadge status={o.status} />
                </Td>
                <Td className="text-right">
                  <Link
                    href={`/admin/orders/${o.id}`}
                    className="rounded-md bg-surface-muted px-2.5 py-1.5 text-xs font-semibold hover:bg-border"
                  >
                    Xử lý
                  </Link>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <div className="mt-5">
        <Pagination page={page} totalPages={data?.totalPages ?? 0} onChange={setPage} />
      </div>
    </>
  );
}
