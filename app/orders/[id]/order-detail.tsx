"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useState } from "react";
import { ApiError } from "@/lib/api";
import { canPayOnline, formatDateTime, GATEWAY_NAME, isOnlineMethod, ONLINE_PAY_WINDOW_MIN, orderApi } from "@/lib/shop";
import type { Order } from "@/lib/shop";
import { PayButton } from "@/components/online-payment";
import { useAsync } from "@/lib/use-async";
import { Modal } from "@/components/modal";
import { ReviewAction } from "./review-action";
import {
  OrderHistoryList,
  OrderItems,
  OrderProgress,
  OrderStatusBadge,
  OrderTotals,
  ShippingInfo,
} from "@/components/order-ui";
import { Alert, Button, Spinner, TextareaField } from "@/components/ui";

export function OrderDetail() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const placed = params.get("placed") === "1";
  const payErr = params.get("payerr") === "1";
  const { data: order, error, loading, reload } = useAsync(`my-order:${id}`, () =>
    orderApi.mineById(id).catch((err) => {
      if (err instanceof ApiError && err.status === 404) return null;
      throw err;
    }),
  );
  const [cancelOpen, setCancelOpen] = useState(false);

  if (loading && !order) {
    return (
      <div className="grid min-h-[40vh] place-items-center text-muted">
        <Spinner className="h-6 w-6" />
      </div>
    );
  }
  if (error) return <Alert>{error}</Alert>;
  if (!order) {
    return (
      <div className="py-20 text-center">
        <h1 className="text-xl font-bold">Không tìm thấy đơn hàng</h1>
        <Link href="/orders" className="mt-4 inline-block font-semibold text-primary hover:underline">
          ← Đơn hàng của tôi
        </Link>
      </div>
    );
  }

  return (
    <>
      {placed && payErr && (
        <Alert>
          Đơn hàng đã được tạo nhưng chưa mở được cổng {isOnlineMethod(order.paymentMethod) ? GATEWAY_NAME[order.paymentMethod] : "thanh toán"}. Bạn
          có thể thanh toán lại ngay bên dưới.
        </Alert>
      )}
      {placed && !payErr && !isOnlineMethod(order.paymentMethod) && (
        <div className="mb-6 flex items-center gap-4 rounded-2xl border border-success/30 bg-success/10 p-5">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-success text-2xl text-white">✓</span>
          <div>
            <p className="text-lg font-bold">Đặt hàng thành công!</p>
            <p className="text-sm text-muted">
              Cảm ơn bạn đã mua sắm tại PC Shop. Chúng tôi sẽ gọi xác nhận đơn trong thời gian sớm nhất.
            </p>
          </div>
        </div>
      )}

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/orders" className="text-sm text-muted hover:text-primary">
            ← Đơn hàng của tôi
          </Link>
          <h1 className="mt-1 flex flex-wrap items-center gap-3 text-2xl font-bold tracking-tight">
            Đơn {order.code} <OrderStatusBadge status={order.status} />
          </h1>
          <p className="text-sm text-muted">Đặt lúc {formatDateTime(order.createdAt)}</p>
        </div>
        {order.status === "NEW" && order.paymentStatus !== "PAID" && (
          <Button variant="outline" onClick={() => setCancelOpen(true)} className="text-danger">
            Huỷ đơn hàng
          </Button>
        )}
        {order.status === "COMPLETED" && (
          <Link
            href={`/orders/${order.id}/return`}
            className="inline-flex h-11 items-center rounded-lg border border-border bg-surface px-5 font-semibold transition hover:bg-surface-muted"
          >
            Đổi trả / Bảo hành
          </Link>
        )}
      </div>

      {canPayOnline(order) && <PayPanel order={order} />}
      {order.paymentStatus === "REFUND_PENDING" && (
        <div className="mb-6 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5">
          <p className="font-bold">Đang chờ hoàn tiền</p>
          <p className="text-sm text-muted">Shop sẽ hoàn tiền về phương thức bạn đã dùng để thanh toán.</p>
        </div>
      )}

      <div className="mb-6 rounded-2xl border border-border bg-surface p-5">
        <OrderProgress order={order} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-2xl border border-border bg-surface p-5 lg:col-span-2">
          <h2 className="mb-1 font-semibold">Sản phẩm</h2>
          <OrderItems
            order={order}
            linkProducts
            renderAction={
              order.status === "COMPLETED"
                ? (it) => it.productId && <ReviewAction orderId={order.id} productId={it.productId} productName={it.productName} />
                : undefined
            }
          />
          <div className="mt-3 border-t border-border pt-4">
            <OrderTotals order={order} />
          </div>
        </section>
        <div className="space-y-6">
          <section className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="mb-3 font-semibold">Giao hàng & thanh toán</h2>
            <ShippingInfo order={order} />
          </section>
          <section className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="mb-4 font-semibold">Lịch sử đơn hàng</h2>
            <OrderHistoryList order={order} />
          </section>
        </div>
      </div>

      <Modal open={cancelOpen} title="Huỷ đơn hàng" onClose={() => setCancelOpen(false)}>
        {cancelOpen && (
          <CancelForm
            orderId={order.id}
            onDone={() => {
              setCancelOpen(false);
              reload();
            }}
          />
        )}
      </Modal>
    </>
  );
}

function PayPanel({ order }: { order: Order }) {
  if (!isOnlineMethod(order.paymentMethod)) return null;
  const method = order.paymentMethod;
  const failed = order.paymentStatus === "FAILED";
  const created = order.createdAt ? new Date(order.createdAt) : null;
  const deadline =
    created && !Number.isNaN(created.getTime()) ? new Date(created.getTime() + ONLINE_PAY_WINDOW_MIN * 60_000) : null;
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5">
      <div className="min-w-0">
        <p className="text-lg font-bold">{failed ? "Thanh toán chưa thành công" : "Đơn hàng đang chờ thanh toán"}</p>
        <p className="text-sm text-muted">
          {failed ? "Lần thanh toán trước không thành công. " : ""}
          Vui lòng thanh toán qua {GATEWAY_NAME[method]}
          {deadline
            ? ` trước ${deadline.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })} ${deadline.toLocaleDateString("vi-VN")}`
            : ` trong ${ONLINE_PAY_WINDOW_MIN} phút kể từ lúc đặt`}
          , quá hạn đơn sẽ tự huỷ.
        </p>
      </div>
      <PayButton method={method} orderId={order.id} label={failed ? "Thanh toán lại" : "Thanh toán ngay"} />
    </div>
  );
}

function CancelForm({ orderId, onDone }: { orderId: number; onDone: () => void }) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit() {
    if (reason.length > 255) return setError("Lý do tối đa 255 ký tự");
    setSaving(true);
    setError(null);
    try {
      await orderApi.cancelMine(orderId, reason.trim() || undefined);
      onDone();
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">Bạn chỉ có thể huỷ khi đơn chưa được xác nhận. Thao tác này không thể hoàn tác.</p>
      {error && <Alert>{error}</Alert>}
      <TextareaField
        label="Lý do huỷ (không bắt buộc)"
        name="reason"
        rows={3}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="vd: Đặt nhầm sản phẩm"
      />
      <div className="flex justify-end">
        <Button onClick={submit} loading={saving} className="bg-danger hover:bg-danger/90">
          Xác nhận huỷ đơn
        </Button>
      </div>
    </div>
  );
}
