import { api } from "./api";
import { qs } from "./catalog";
import { returnApi } from "./returns";
import type { Page } from "./types";

// ---- refunds: money collected online that the shop owes back ---------------

export interface Refund {
  paymentId: number;
  orderId: number;
  method: string;
  txnRef?: string;
  /** Gateway transaction id, to look up on the merchant portal. */
  transactionCode?: string | null;
  amount: number;
  paidAt?: string;
  refundReason?: string | null;
  refundRequestedAt?: string;
  refundedAt?: string | null;
}

export const refundApi = {
  /** Oldest first. pendingOnly=false also lists what was already refunded. */
  search: (pendingOnly: boolean, page: number, size = 20) =>
    api<Page<Refund>>(`/admin/payments/refunds${qs({ pendingOnly: String(pendingOnly), page, size })}`, { auth: true }),
  /** Only records it: the money itself is sent by hand on the VNPay/MoMo portal. */
  markRefunded: (paymentId: number) => api<unknown>(`/admin/payments/${paymentId}/mark-refunded`, { method: "POST", auth: true }),
};

// ---- outbox: emails waiting, sent or failed --------------------------------

export type OutboxStatus = "PENDING" | "DONE" | "FAILED";

export const OUTBOX_STATUS: Record<OutboxStatus, { label: string; className: string }> = {
  PENDING: { label: "Đang chờ gửi", className: "bg-amber-500/15 text-amber-600 dark:text-amber-400" },
  DONE: { label: "Đã gửi", className: "bg-success/15 text-success" },
  FAILED: { label: "Gửi lỗi", className: "bg-danger/15 text-danger" },
};

export const OUTBOX_TYPE: Record<string, string> = {
  EMAIL: "Email",
  ORDER_PLACED: "Đặt hàng",
  ORDER_PAID: "Thanh toán đơn",
  ORDER_STATUS_CHANGED: "Đổi trạng thái đơn",
  RETURN_STATUS_CHANGED: "Đổi trạng thái đổi trả",
  PRICE_DROPPED: "Giảm giá sản phẩm",
  BACK_IN_STOCK: "Có hàng trở lại",
};

export interface OutboxMessage {
  id: number;
  type: string;
  description?: string | null;
  status: OutboxStatus;
  attempts: number;
  nextAttemptAt?: string | null;
  lastError?: string | null;
  createdAt?: string;
  completedAt?: string | null;
}

export const outboxApi = {
  search: (q: { status?: string; type?: string; page: number; size?: number }) =>
    api<Page<OutboxMessage>>(`/admin/outbox-messages${qs({ status: q.status, type: q.type, page: q.page, size: q.size ?? 20 })}`, {
      auth: true,
    }),
  /** Only FAILED messages (409 otherwise). */
  retry: (id: number) => api<unknown>(`/admin/outbox-messages/${id}/retry`, { method: "POST", auth: true }),
};

// ---- sidebar badges --------------------------------------------------------

/** Fired after an admin action that changes one of the counts. */
export const ADMIN_COUNTS_EVENT = "pcshop:admin-counts";
export const refreshAdminCounts = () => window.dispatchEvent(new Event(ADMIN_COUNTS_EVENT));

/** Work waiting for an admin, by sidebar link. A failed count is just left out. */
export async function adminCounts(): Promise<Record<string, number>> {
  const [returns, refunds, emails] = await Promise.allSettled([
    returnApi.searchAdmin({ status: "REQUESTED", page: 0, size: 1 }),
    refundApi.search(true, 0, 1),
    outboxApi.search({ status: "FAILED", page: 0, size: 1 }),
  ]);
  const total = (r: PromiseSettledResult<Page<unknown>>) => (r.status === "fulfilled" ? r.value.totalElements : 0);
  return { "/admin/returns": total(returns), "/admin/refunds": total(refunds), "/admin/emails": total(emails) };
}
