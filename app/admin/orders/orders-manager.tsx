"use client";

import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";
import { formatPrice } from "@/lib/catalog";
import { formatDateTime, GATEWAY_NAME, isOnlineMethod, ORDER_STATUS, orderApi, PAYMENT_STATUS } from "@/lib/shop";
import type { OrderStatus } from "@/lib/shop";
import { useAsync } from "@/lib/use-async";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/order-ui";
import { Alert, Button, EmptyState, Pagination } from "@/components/ui";
import { PageHeader } from "../admin-shell";
import { Table, Td, Th } from "../table";

const TABS: ("" | OrderStatus)[] = ["", "NEW", "CONFIRMED", "SHIPPING", "COMPLETED", "CANCELLED"];
const PAY_STATUSES = ["PENDING", "PAID", "FAILED", "REFUND_PENDING", "REFUNDED"];
const PAY_METHODS = [
  ["COD", "COD"],
  ["VNPAY", "VNPay"],
  ["MOMO", "MoMo"],
];

interface Filters {
  keyword: string;
  status: "" | OrderStatus;
  paymentStatus: string;
  paymentMethod: string;
  from: string;
  to: string;
}

const EMPTY: Filters = { keyword: "", status: "", paymentStatus: "", paymentMethod: "", from: "", to: "" };

export function OrdersManager() {
  const [f, setF] = useState<Filters>(EMPTY);
  const [input, setInput] = useState("");
  const [page, setPage] = useState(0);
  const [dateError, setDateError] = useState<string | null>(null);

  const key = `admin-orders:${JSON.stringify(f)}:${page}`;
  const { data, error, loading } = useAsync(key, () =>
    orderApi.searchAdmin({
      keyword: f.keyword || undefined,
      status: f.status || undefined,
      paymentStatus: f.paymentStatus || undefined,
      paymentMethod: f.paymentMethod || undefined,
      from: f.from || undefined,
      to: f.to || undefined,
      page,
    }),
  );

  const set = (patch: Partial<Filters>) => {
    setF((prev) => ({ ...prev, ...patch }));
    setPage(0);
  };

  function setDate(which: "from" | "to", v: string) {
    const next = { ...f, [which]: v };
    if (next.from && next.to && next.from > next.to) return setDateError("Ngày bắt đầu phải trước ngày kết thúc.");
    setDateError(null);
    set({ [which]: v });
  }

  function search(e: FormEvent) {
    e.preventDefault();
    const k = input.trim();
    if (k.length > 100) return;
    set({ keyword: k });
  }

  const filtered = f.keyword || f.paymentStatus || f.paymentMethod || f.from || f.to;
  // Shortcut: paid online but still waiting for the shop to confirm.
  const paidWaiting = f.status === "NEW" && f.paymentStatus === "PAID";

  const select = "h-10 rounded-lg border border-border bg-surface px-2 text-sm";

  return (
    <>
      <PageHeader title="Đơn hàng" subtitle={data ? `${data.totalElements} đơn` : undefined} />

      <div className="mb-3 flex gap-1 overflow-x-auto rounded-xl border border-border bg-surface p-1">
        {TABS.map((s) => (
          <button
            key={s || "all"}
            onClick={() => set({ status: s })}
            className={`shrink-0 rounded-lg px-4 py-2 text-sm font-medium transition ${
              f.status === s ? "bg-primary text-primary-foreground" : "text-muted hover:bg-surface-muted hover:text-foreground"
            }`}
          >
            {s ? ORDER_STATUS[s].label : "Tất cả"}
          </button>
        ))}
      </div>

      <div className="mb-4 space-y-2 rounded-xl border border-border bg-surface p-3">
        <div className="flex flex-wrap items-center gap-2">
          <form onSubmit={search} className="flex min-w-0 flex-1 gap-2 sm:min-w-72">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={100}
              placeholder="Mã đơn (#53), tên/SĐT người nhận, mã vận đơn, email…"
              aria-label="Tìm đơn hàng"
              className="h-10 min-w-0 flex-1 rounded-lg border border-border bg-surface px-3 text-sm outline-none focus:border-primary"
            />
            <Button type="submit" variant="outline" className="!h-10 text-sm">
              Tìm
            </Button>
          </form>
          <select value={f.paymentMethod} onChange={(e) => set({ paymentMethod: e.target.value })} aria-label="Phương thức thanh toán" className={select}>
            <option value="">Mọi phương thức</option>
            {PAY_METHODS.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
          <select value={f.paymentStatus} onChange={(e) => set({ paymentStatus: e.target.value })} aria-label="Trạng thái thanh toán" className={select}>
            <option value="">Mọi trạng thái TT</option>
            {PAY_STATUSES.map((s) => (
              <option key={s} value={s}>
                {PAYMENT_STATUS[s]?.label ?? s}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted">Ngày đặt</span>
          <input type="date" value={f.from} max={f.to || undefined} onChange={(e) => setDate("from", e.target.value)} aria-label="Từ ngày" className={select} />
          <span className="text-muted">→</span>
          <input type="date" value={f.to} min={f.from || undefined} onChange={(e) => setDate("to", e.target.value)} aria-label="Đến ngày" className={select} />
          <button
            type="button"
            onClick={() => (paidWaiting ? set({ status: "", paymentStatus: "" }) : set({ status: "NEW", paymentStatus: "PAID" }))}
            aria-pressed={paidWaiting}
            className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
              paidWaiting ? "border-primary bg-primary/10 text-primary" : "border-border text-muted hover:border-primary/40 hover:text-foreground"
            }`}
          >
            Đã thanh toán online · chờ xác nhận
          </button>
          {(filtered || f.status) && (
            <button
              type="button"
              onClick={() => {
                setF(EMPTY);
                setInput("");
                setPage(0);
                setDateError(null);
              }}
              className="ml-auto text-sm font-semibold text-primary hover:underline"
            >
              Xoá bộ lọc
            </button>
          )}
        </div>
        {dateError && <p className="text-sm text-danger">{dateError}</p>}
      </div>

      {error && <Alert>{error}</Alert>}
      {data && data.content.length === 0 ? (
        <EmptyState>{filtered ? "Không có đơn hàng nào khớp bộ lọc." : "Không có đơn hàng nào."}</EmptyState>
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
                  {o.itemCount ? <p className="text-xs text-muted">{o.itemCount} sản phẩm</p> : null}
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
                  {o.paymentMethod && (
                    <p className="mb-1 text-xs font-semibold">{isOnlineMethod(o.paymentMethod) ? GATEWAY_NAME[o.paymentMethod] : o.paymentMethod}</p>
                  )}
                  {o.paymentStatus ? <PaymentStatusBadge status={o.paymentStatus} /> : "—"}
                </Td>
                <Td>
                  <OrderStatusBadge status={o.status} />
                  {o.shipment ? (
                    <p className="mt-1 whitespace-nowrap text-xs text-muted">
                      {o.shipment.carrierName} · <span className="font-mono">{o.shipment.trackingCode}</span>
                    </p>
                  ) : (
                    o.status === "SHIPPING" && <p className="mt-1 whitespace-nowrap text-xs font-semibold text-amber-600 dark:text-amber-400">Chưa có mã vận đơn</p>
                  )}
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
