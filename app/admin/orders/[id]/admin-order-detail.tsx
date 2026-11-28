"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { formatDateTime, GATEWAY_NAME, isOnlineMethod, NEXT_STATUSES, ORDER_STATUS, orderApi } from "@/lib/shop";
import type { OrderStatus } from "@/lib/shop";
import { useAsync } from "@/lib/use-async";
import {
  OrderHistoryList,
  OrderItems,
  OrderProgress,
  OrderStatusBadge,
  OrderTotals,
  ShippingInfo,
} from "@/components/order-ui";
import { Alert, Button, Spinner } from "@/components/ui";
import { useNotice } from "../../table";

const ACTION: Record<OrderStatus, { label: string; hint: string }> = {
  NEW: { label: "", hint: "" },
  CONFIRMED: { label: "Xác nhận đơn", hint: "Đã liên hệ và xác nhận với khách" },
  SHIPPING: { label: "Giao hàng", hint: "Hàng rời kho — tồn kho sẽ bị trừ" },
  COMPLETED: { label: "Hoàn thành", hint: "Đã giao xong — đơn COD chuyển sang Đã thanh toán" },
  CANCELLED: { label: "Huỷ đơn", hint: "Trả lại số hàng đang giữ cho đơn" },
};

export function AdminOrderDetail() {
  const { id } = useParams<{ id: string }>();
  const { data: order, error, loading, reload } = useAsync(`admin-order:${id}`, () => orderApi.byIdAdmin(id));
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<OrderStatus | null>(null);
  const notice = useNotice();

  async function change(status: OrderStatus) {
    const pm = order!.paymentMethod;
    const gateway = isOnlineMethod(pm) ? GATEWAY_NAME[pm] : null;
    const onlineUnpaid = gateway !== null && order!.paymentStatus !== "PAID";
    const onlinePaid = gateway !== null && order!.paymentStatus === "PAID";
    if (status === "CANCELLED") {
      const msg = onlinePaid
        ? `Đơn này đã thanh toán qua ${gateway}. Huỷ đơn thì bạn cần hoàn tiền cho khách. Tiếp tục huỷ?`
        : "Huỷ đơn hàng này?";
      if (!confirm(msg)) return;
    }
    if (status === "CONFIRMED" && onlineUnpaid && !confirm(`Khách chưa thanh toán ${gateway} cho đơn này. Vẫn xác nhận đơn?`)) return;
    if (note.length > 255) return notice.show("error", "Ghi chú tối đa 255 ký tự");
    setBusy(status);
    try {
      await orderApi.setStatus(order!.id, status, note.trim() || undefined);
      setNote("");
      notice.show("success", `Đã chuyển đơn sang “${ORDER_STATUS[status].label}”.`);
      reload();
    } catch (err) {
      notice.show("error", (err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  if (error) return <Alert>{error}</Alert>;
  if (loading && !order) return <Spinner className="h-6 w-6 text-muted" />;
  if (!order) return null;

  const next = NEXT_STATUSES[order.status] ?? [];

  return (
    <>
      <div className="mb-5">
        <Link href="/admin/orders" className="text-sm text-muted hover:text-primary">
          ← Danh sách đơn hàng
        </Link>
        <h1 className="mt-1 flex flex-wrap items-center gap-3 text-2xl font-bold tracking-tight">
          Đơn {order.code} <OrderStatusBadge status={order.status} />
        </h1>
        <p className="text-sm text-muted">
          Đặt lúc {formatDateTime(order.createdAt)}
          {order.customer ? ` · Tài khoản @${order.customer}` : ""}
          {order.userId && (
            <>
              {" · "}
              <Link href={`/admin/users/${order.userId}`} className="font-semibold text-primary hover:underline">
                Xem khách hàng →
              </Link>
            </>
          )}
        </p>
      </div>
      {notice.node}

      <div className="mb-6 rounded-xl border border-border bg-surface p-5">
        <OrderProgress order={order} />
      </div>

      {next.length > 0 && (
        <section className="mb-6 rounded-xl border border-primary/30 bg-primary/5 p-5">
          <h2 className="font-semibold">Xử lý đơn hàng</h2>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Ghi chú (không bắt buộc), vd: Đã gọi xác nhận với khách"
            className="mt-3 h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm outline-none focus:border-primary"
            aria-label="Ghi chú"
          />
          <div className="mt-3 flex flex-wrap gap-3">
            {next.map((s) => (
              <div key={s} className="flex flex-col gap-1">
                <Button
                  onClick={() => change(s)}
                  loading={busy === s}
                  disabled={busy !== null}
                  variant={s === "CANCELLED" ? "outline" : "primary"}
                  className={s === "CANCELLED" ? "text-danger" : ""}
                >
                  {ACTION[s].label}
                </Button>
                <span className="max-w-56 text-xs text-muted">{ACTION[s].hint}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-xl border border-border bg-surface p-5 lg:col-span-2">
          <h2 className="mb-1 font-semibold">Sản phẩm</h2>
          <OrderItems order={order} />
          <div className="mt-3 border-t border-border pt-4">
            <OrderTotals order={order} />
          </div>
        </section>
        <div className="space-y-6">
          <section className="rounded-xl border border-border bg-surface p-5">
            <h2 className="mb-3 font-semibold">Giao hàng & thanh toán</h2>
            <ShippingInfo order={order} />
          </section>
          <section className="rounded-xl border border-border bg-surface p-5">
            <h2 className="mb-4 font-semibold">Lịch sử</h2>
            <OrderHistoryList order={order} />
          </section>
        </div>
      </div>
    </>
  );
}
