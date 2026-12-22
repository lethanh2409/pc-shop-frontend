import { api, ApiError } from "./api";
import { qs } from "./catalog";
import { parseShopTime } from "./flash-sale";
import type { Order } from "./shop";
import type { Page } from "./types";

// ---- constants (mirror backend rules, for display only) -------------------

export type ReturnType = "REFUND" | "EXCHANGE" | "REPAIR";
export type ReturnReason = "DEFECTIVE" | "WRONG_ITEM" | "NOT_AS_DESCRIBED" | "CHANGED_MIND";
export type ReturnStatus = "REQUESTED" | "APPROVED" | "RECEIVED" | "COMPLETED" | "REJECTED" | "CANCELLED";

export const RETURN_TYPE: Record<ReturnType, { label: string; hint: string; window: string; reasons: ReturnReason[] }> = {
  REFUND: {
    label: "Trả hàng, hoàn tiền",
    hint: "Trả sản phẩm và nhận lại tiền",
    window: "trong 7 ngày",
    reasons: ["DEFECTIVE", "WRONG_ITEM", "NOT_AS_DESCRIBED", "CHANGED_MIND"],
  },
  EXCHANGE: {
    label: "Đổi sản phẩm mới",
    hint: "Đổi sang sản phẩm mới cùng loại",
    window: "trong 30 ngày",
    reasons: ["DEFECTIVE", "WRONG_ITEM", "NOT_AS_DESCRIBED"],
  },
  REPAIR: {
    label: "Bảo hành, sửa chữa",
    hint: "Gửi sản phẩm lỗi để sửa",
    window: "trong 36 tháng",
    reasons: ["DEFECTIVE"],
  },
};
export const RETURN_TYPES = Object.keys(RETURN_TYPE) as ReturnType[];

export const RETURN_REASON: Record<ReturnReason, string> = {
  DEFECTIVE: "Sản phẩm bị lỗi",
  WRONG_ITEM: "Giao sai sản phẩm",
  NOT_AS_DESCRIBED: "Không đúng mô tả",
  CHANGED_MIND: "Đổi ý, không còn nhu cầu",
};

export const RETURN_STATUS: Record<ReturnStatus, { label: string; className: string }> = {
  REQUESTED: { label: "Chờ duyệt", className: "bg-blue-500/15 text-blue-600 dark:text-blue-400" },
  APPROVED: { label: "Đã duyệt", className: "bg-violet-500/15 text-violet-600 dark:text-violet-400" },
  RECEIVED: { label: "Đã nhận hàng", className: "bg-amber-500/15 text-amber-600 dark:text-amber-400" },
  COMPLETED: { label: "Hoàn tất", className: "bg-success/15 text-success" },
  REJECTED: { label: "Bị từ chối", className: "bg-danger/15 text-danger" },
  CANCELLED: { label: "Đã huỷ", className: "bg-muted/15 text-muted" },
};
export const RETURN_FLOW: ReturnStatus[] = ["REQUESTED", "APPROVED", "RECEIVED", "COMPLETED"];

export const MAX_RETURN_IMAGES = 5;
export const MAX_RETURN_DESCRIPTION = 2000;
export const MAX_RETURN_NOTE = 500;

/** Whether the request window has clearly passed. One day of slack: the server has the final say. */
export function returnWindowPassed(type: ReturnType, order: Order, now = Date.now()): boolean {
  const done = parseShopTime(order.history.findLast((h) => h.status === "COMPLETED")?.createdAt);
  if (Number.isNaN(done)) return false;
  const end = new Date(done);
  if (type === "REPAIR") end.setMonth(end.getMonth() + 36);
  else end.setDate(end.getDate() + (type === "REFUND" ? 7 : 30));
  return now > end.getTime() + 86_400_000;
}

// ---- types -----------------------------------------------------------------

export interface ReturnItem {
  /** Id of the request line (used by restocks), not of the order line. */
  id: number;
  productId?: number;
  productName: string;
  slug?: string;
  thumbnail?: string | null;
  quantity: number;
  unitPrice?: number;
}

export interface ReturnHistory {
  status: ReturnStatus;
  note?: string | null;
  changedBy?: string | null;
  createdAt?: string;
}

export interface ReturnRequest {
  id: number;
  orderId: number;
  userId?: number;
  type: ReturnType;
  reason: ReturnReason;
  status: ReturnStatus;
  unitCount: number;
  refundAmount: number | null;
  createdAt?: string;
  description?: string | null;
  paymentMethod?: string;
  refundAccount?: string | null;
  imageUrls: string[];
  items: ReturnItem[];
  history: ReturnHistory[];
}

/** Money due to the customer; null for an exchange, a repair, and a refused or cancelled request. */
export function refundOf(r: Pick<ReturnRequest, "type" | "status" | "refundAmount">): number | null {
  return r.type === "REFUND" && r.status !== "REJECTED" && r.status !== "CANCELLED" ? r.refundAmount : null;
}

export interface ReturnInput {
  type: ReturnType;
  reason: ReturnReason;
  description: string;
  items: { orderItemId: number; quantity: number }[];
  refundAccount?: string;
  imageUrls: string[];
}

export interface CompleteReturnInput {
  restocks: { itemId: number; quantity: number }[];
  /** Null = the computed amount. May only be lowered, with a note. */
  refundAmount: number | null;
  note: string | null;
}

// ---- normalizers (Postman has no sample responses) -------------------------

/* eslint-disable @typescript-eslint/no-explicit-any */
const num = (v: any): number | undefined => (v === null || v === undefined || v === "" ? undefined : Number(v));

function normalizeReturn(r: any): ReturnRequest {
  const items: ReturnItem[] = (r.items ?? []).map((i: any) => ({
    id: Number(i.id),
    productId: num(i.productId ?? i.product?.id),
    productName: i.productName ?? i.product?.productName ?? "",
    slug: i.slug ?? i.productSlug ?? i.product?.slug,
    thumbnail: i.thumbnail ?? i.productThumbnail ?? i.product?.thumbnail ?? null,
    quantity: num(i.quantity) ?? 1,
    unitPrice: num(i.unitPrice ?? i.price),
  }));
  const history: ReturnHistory[] = (r.statusHistory ?? r.history ?? []).map((h: any) => ({
    status: h.status ?? h.toStatus ?? h.newStatus,
    note: h.note ?? null,
    changedBy: h.changedBy ?? null,
    createdAt: h.createdAt ?? h.changedAt,
  }));
  history.sort((a, b) => (a.createdAt ?? "").localeCompare(b.createdAt ?? ""));
  return {
    id: Number(r.id),
    orderId: Number(r.orderId),
    userId: num(r.userId),
    type: r.type,
    reason: r.reason,
    status: r.status,
    unitCount: num(r.unitCount) ?? items.reduce((s, i) => s + i.quantity, 0),
    refundAmount: num(r.refundAmount) ?? null,
    createdAt: r.createdAt,
    description: r.description,
    paymentMethod: r.paymentMethod,
    refundAccount: r.refundAccount,
    imageUrls: r.imageUrls ?? [],
    items,
    history,
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

const page = async (path: string): Promise<Page<ReturnRequest>> => {
  const p = await api<Page<unknown>>(path, { auth: true });
  return { ...p, content: p.content.map(normalizeReturn) };
};

const statusName = (s: string) => `“${RETURN_STATUS[s as ReturnStatus]?.label ?? s}”`;

/**
 * The backend explains a refusal in English. These are the ones people can run
 * into on the return screens; any other message is kept as it is.
 */
export function returnErrorText(message: string): string {
  let m = message.match(/^(.+): (\d+) unit\(s\) can still be returned/);
  if (m) return m[2] === "0" ? `“${m[1]}” đã được hoàn tiền hoặc đang có yêu cầu khác.` : `“${m[1]}” chỉ còn ${m[2]} sản phẩm đổi trả được.`;

  m = message.match(/^The time to request a (\w+) for this order ended on (\d+)-(\d+)-(\d+)/);
  if (m) return `Đơn này đã hết hạn “${RETURN_TYPE[m[1] as ReturnType]?.label ?? m[1]}” từ ngày ${m[4]}/${m[3]}/${m[2]}.`;

  m = message.match(/^Cannot change return status from (\w+) to (\w+)/);
  if (m) return `Yêu cầu đang ở trạng thái ${statusName(m[1])}, không chuyển sang ${statusName(m[2])} được.`;

  m = message.match(/^Not enough stock: (.+)$/);
  if (m) return `Không đủ hàng trong kho: ${m[1].replace(/available (\d+), requested (\d+)/g, "còn $1, cần $2")}.`;

  return message;
}

const post = (path: string, body?: unknown) =>
  api<unknown>(path, { method: "POST", body, auth: true }).catch((err: unknown) => {
    if (err instanceof ApiError) err.message = returnErrorText(err.message);
    throw err;
  });

const step = (id: number, action: string, body?: unknown) => post(`/admin/returns/${id}/${action}`, body);

// ---- api -------------------------------------------------------------------

export const returnApi = {
  create: async (orderId: number, body: ReturnInput) => normalizeReturn(await post(`/orders/${orderId}/returns`, body)),
  mine: (p: number, size = 10) => page(`/returns${qs({ page: p, size })}`),
  mineById: async (id: number | string) => normalizeReturn(await api<unknown>(`/returns/${id}`, { auth: true })),
  cancelMine: (id: number) => post(`/returns/${id}/cancel`),

  /** Oldest first: a work queue. */
  searchAdmin: (q: { status?: string; type?: string; orderId?: string; page: number; size?: number }) =>
    page(`/admin/returns${qs({ status: q.status, type: q.type, orderId: q.orderId, page: q.page, size: q.size ?? 20 })}`),
  byIdAdmin: async (id: number | string) => normalizeReturn(await api<unknown>(`/admin/returns/${id}`, { auth: true })),
  approve: (id: number, note?: string) => step(id, "approve", note ? { note } : {}),
  receive: (id: number, note?: string) => step(id, "receive", note ? { note } : {}),
  /** Stock and money change only here. */
  complete: (id: number, body: CompleteReturnInput) => step(id, "complete", body),
  reject: (id: number, note: string) => step(id, "reject", { note }),
};
