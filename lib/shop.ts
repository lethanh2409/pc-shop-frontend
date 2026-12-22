import { api } from "./api";
import { qs } from "./catalog";
import type { Page } from "./types";
import { normalizeProductFlash } from "./flash-sale";
import type { ProductFlash } from "./flash-sale";

// ---- constants (mirror backend rules, for display only) -------------------

export const SHIPPING_FEE = 30_000;
export const FREE_SHIP_THRESHOLD = 5_000_000;
export const MAX_LINE_QTY = 99;

export type OrderStatus = "NEW" | "CONFIRMED" | "SHIPPING" | "COMPLETED" | "CANCELLED";

export const ORDER_STATUS: Record<OrderStatus, { label: string; className: string }> = {
  NEW: { label: "Chờ xác nhận", className: "bg-blue-500/15 text-blue-600 dark:text-blue-400" },
  CONFIRMED: { label: "Đã xác nhận", className: "bg-violet-500/15 text-violet-600 dark:text-violet-400" },
  SHIPPING: { label: "Đang giao", className: "bg-amber-500/15 text-amber-600 dark:text-amber-400" },
  COMPLETED: { label: "Hoàn thành", className: "bg-success/15 text-success" },
  CANCELLED: { label: "Đã huỷ", className: "bg-muted/15 text-muted" },
};

export const ORDER_FLOW: OrderStatus[] = ["NEW", "CONFIRMED", "SHIPPING", "COMPLETED"];

/** Transitions the backend accepts from each status (admin). */
export const NEXT_STATUSES: Record<OrderStatus, OrderStatus[]> = {
  NEW: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["SHIPPING", "CANCELLED"],
  SHIPPING: ["COMPLETED"],
  COMPLETED: [],
  CANCELLED: [],
};

export type PaymentMethod = "COD" | "VNPAY" | "MOMO";
export type OnlineMethod = Exclude<PaymentMethod, "COD">;
export const ONLINE_METHODS: OnlineMethod[] = ["VNPAY", "MOMO"];
export const isOnlineMethod = (m?: string): m is OnlineMethod => m === "VNPAY" || m === "MOMO";

/** Display names of the online gateways. */
export const GATEWAY_NAME: Record<OnlineMethod, string> = { VNPAY: "VNPay", MOMO: "MoMo" };

/** MoMo rejects orders above this total (backend answers 409 at checkout). */
export const MOMO_MAX_TOTAL = 50_000_000;

export const PAYMENT_METHOD: Record<string, string> = {
  COD: "Thanh toán khi nhận hàng (COD)",
  VNPAY: "VNPay (thẻ ATM, Visa/Master, QR)",
  MOMO: "Ví MoMo",
};
export const PAYMENT_STATUS: Record<string, { label: string; className: string }> = {
  UNPAID: { label: "Chưa thanh toán", className: "bg-muted/15 text-muted" },
  PENDING: { label: "Chưa thanh toán", className: "bg-amber-500/15 text-amber-600 dark:text-amber-400" },
  PAID: { label: "Đã thanh toán", className: "bg-success/15 text-success" },
  FAILED: { label: "Thanh toán lỗi", className: "bg-danger/15 text-danger" },
  /** Paid order was cancelled: the shop still owes the customer. */
  REFUND_PENDING: { label: "Chờ hoàn tiền", className: "bg-amber-500/15 text-amber-600 dark:text-amber-400" },
  REFUNDED: { label: "Đã hoàn tiền", className: "bg-violet-500/15 text-violet-600 dark:text-violet-400" },
};

/** Unpaid online (VNPay/MoMo) orders are auto-cancelled after this many minutes. */
export const ONLINE_PAY_WINDOW_MIN = 30;

/** VNPay vnp_ResponseCode → message for the customer. */
export const VNPAY_RESPONSE: Record<string, string> = {
  "00": "Giao dịch thành công.",
  "07": "Giao dịch bị nghi ngờ gian lận.",
  "09": "Thẻ/tài khoản chưa đăng ký Internet Banking.",
  "10": "Xác thực thông tin thẻ/tài khoản sai quá 3 lần.",
  "11": "Hết thời gian chờ thanh toán.",
  "12": "Thẻ/tài khoản bị khoá.",
  "13": "Nhập sai mật khẩu xác thực (OTP).",
  "24": "Bạn đã huỷ giao dịch.",
  "51": "Tài khoản không đủ số dư.",
  "65": "Tài khoản đã vượt quá hạn mức giao dịch trong ngày.",
  "75": "Ngân hàng thanh toán đang bảo trì.",
  "79": "Nhập sai mật khẩu thanh toán quá số lần quy định.",
};

/** MoMo resultCode → message for the customer. */
export const MOMO_RESPONSE: Record<string, string> = {
  "0": "Giao dịch thành công.",
  "1001": "Tài khoản không đủ số dư.",
  "1002": "Giao dịch bị từ chối bởi nhà phát hành.",
  "1003": "Giao dịch đã bị huỷ.",
  "1004": "Số tiền vượt hạn mức thanh toán của bạn.",
  "1005": "Link hoặc mã QR thanh toán đã hết hạn.",
  "1006": "Bạn đã từ chối/huỷ thanh toán.",
  "1007": "Tài khoản MoMo đang bị tạm khoá.",
  "1017": "Giao dịch đã bị huỷ.",
  "1026": "Giao dịch bị hạn chế theo quy định của MoMo.",
  "1080": "Giao dịch bị từ chối.",
  "9000": "Giao dịch đã được xác nhận thành công.",
};

export const GATEWAY_RESPONSE: Record<OnlineMethod, Record<string, string>> = {
  VNPAY: VNPAY_RESPONSE,
  MOMO: MOMO_RESPONSE,
};

/** The customer can (re)start an online payment for this order. */
export const canPayOnline = (o: Order) =>
  isOnlineMethod(o.paymentMethod) && o.status === "NEW" && (o.paymentStatus === "PENDING" || o.paymentStatus === "FAILED");

// ---- types -----------------------------------------------------------------

export interface CartItem {
  productId: number;
  productName: string;
  slug?: string;
  sku?: string;
  thumbnail?: string | null;
  unitPrice: number;
  /** Original price when the item is on sale. */
  originalPrice?: number | null;
  quantity: number;
  lineTotal: number;
  availableQuantity?: number | null;
  available: boolean;
  /** Flash sale applied to this line, if any. */
  flashSale?: ProductFlash | null;
  /** How many units of the line get the flash price (the rest is regular price). */
  flashSaleQuantity?: number | null;
}

export interface Cart {
  items: CartItem[];
  totalQuantity: number;
  subtotal: number;
  hasUnavailableItems: boolean;
}

export type Carrier = "GHN" | "GHTK" | "VIETTEL_POST" | "JT_EXPRESS" | "EMS";

export const CARRIERS: { value: Carrier; label: string }[] = [
  { value: "GHN", label: "Giao Hàng Nhanh (GHN)" },
  { value: "GHTK", label: "Giao Hàng Tiết Kiệm (GHTK)" },
  { value: "VIETTEL_POST", label: "Viettel Post" },
  { value: "JT_EXPRESS", label: "J&T Express" },
  { value: "EMS", label: "EMS" },
];

/** 5–50 characters: letters, digits, dot, dash, underscore. */
export const TRACKING_RE = /^[A-Za-z0-9._-]{5,50}$/;

export interface Shipment {
  carrier: Carrier;
  carrierName: string;
  trackingCode: string;
  trackingUrl?: string | null;
}

export interface OrderItem {
  /** Order line id (return requests refer to it, not to productId). */
  id?: number;
  productId?: number;
  productName: string;
  slug?: string;
  sku?: string;
  thumbnail?: string | null;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  /** Line bought at a flash-sale price. */
  flashSale?: boolean;
}

export interface OrderHistory {
  status: OrderStatus;
  fromStatus?: OrderStatus | null;
  note?: string | null;
  changedBy?: string | null;
  createdAt?: string;
}

export interface Order {
  id: number;
  code: string;
  status: OrderStatus;
  paymentMethod?: string;
  paymentStatus?: string;
  receiverName?: string;
  phone?: string;
  address?: string;
  note?: string | null;
  customer?: string;
  /** Owner of the order (admin order detail). */
  userId?: number;
  subtotal: number;
  couponCode?: string | null;
  discountAmount: number;
  shippingFee: number;
  total: number;
  itemCount?: number;
  createdAt?: string;
  /** Null until the shop enters a tracking code. */
  shipment: Shipment | null;
  items: OrderItem[];
  history: OrderHistory[];
}

export interface AdminOrderQuery {
  keyword?: string;
  status?: string;
  paymentStatus?: string;
  paymentMethod?: string;
  from?: string;
  to?: string;
  page: number;
  size?: number;
}

export type StockTxType = "IMPORT" | "EXPORT" | "ADJUST" | "RETURN";

export const STOCK_TX_TYPE: Record<StockTxType, { label: string; className: string }> = {
  IMPORT: { label: "Nhập kho", className: "bg-success/15 text-success" },
  EXPORT: { label: "Xuất kho", className: "bg-blue-500/15 text-blue-600 dark:text-blue-400" },
  ADJUST: { label: "Kiểm kê", className: "bg-amber-500/15 text-amber-600 dark:text-amber-400" },
  RETURN: { label: "Hàng trả về", className: "bg-violet-500/15 text-violet-600 dark:text-violet-400" },
};

export interface StockTransaction {
  id: number;
  productId: number;
  productName: string;
  sku?: string;
  type: StockTxType;
  quantity: number;
  /** Signed effect on stock: +3 import, −2 export, −1 adjust. */
  stockChange: number;
  referenceType?: string | null;
  referenceId?: number | null;
  note?: string | null;
  /** Admin username; null = system (order shipping) or legacy rows. */
  createdBy?: string | null;
  createdAt: string;
}

export interface StockHistoryQuery {
  productId?: number | string;
  type?: string;
  from?: string;
  to?: string;
  page: number;
  size?: number;
}

export interface Inventory {
  productId?: number;
  quantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  updatedAt?: string;
}

/** Either addressId (from the address book) or the three manual fields. */
export interface CheckoutRequest {
  addressId?: number;
  receiverName?: string;
  phone?: string;
  address?: string;
  note?: string;
  couponCode?: string;
  paymentMethod: PaymentMethod;
}

export interface PaymentLink {
  orderId: number;
  txnRef: string;
  paymentUrl: string;
  expiresAt?: string;
}

export interface PaymentResult {
  orderId: number;
  txnRef?: string;
  paid: boolean;
  responseCode?: string;
}

// ---- normalizers -----------------------------------------------------------
// No sample responses in Postman; accept the usual Spring DTO variants.

/* eslint-disable @typescript-eslint/no-explicit-any */
const num = (v: any): number | undefined => (v === null || v === undefined || v === "" ? undefined : Number(v));

function normalizeCartItem(i: any): CartItem {
  const p = i.product ?? {};
  const unitPrice = num(i.unitPrice ?? i.currentPrice ?? i.finalPrice ?? i.price ?? p.finalPrice ?? p.price) ?? 0;
  const quantity = num(i.quantity) ?? 1;
  const original = num(i.originalPrice ?? (i.discountPrice != null ? i.price : undefined));
  return {
    productId: num(i.productId ?? p.id)!,
    productName: i.productName ?? p.productName ?? "",
    slug: i.slug ?? i.productSlug ?? p.slug,
    sku: i.sku ?? p.sku,
    thumbnail: i.thumbnail ?? i.productThumbnail ?? p.thumbnail ?? null,
    unitPrice,
    originalPrice: original && original > unitPrice ? original : null,
    quantity,
    lineTotal: num(i.lineTotal ?? i.subtotal ?? i.totalPrice ?? i.amount) ?? unitPrice * quantity,
    availableQuantity: num(i.availableQuantity ?? i.availableStock ?? i.stock) ?? null,
    available: i.available ?? i.isAvailable ?? true,
    flashSale: normalizeProductFlash(i.flashSale),
    flashSaleQuantity: num(i.flashSaleQuantity) ?? null,
  };
}

export function normalizeCart(c: any): Cart {
  const items = (c?.items ?? c?.cartItems ?? []).map(normalizeCartItem);
  return {
    items,
    totalQuantity: num(c?.totalQuantity ?? c?.totalItems) ?? items.reduce((s: number, i: CartItem) => s + i.quantity, 0),
    subtotal: num(c?.subtotal ?? c?.totalPrice ?? c?.total) ?? items.reduce((s: number, i: CartItem) => s + i.lineTotal, 0),
    hasUnavailableItems: c?.hasUnavailableItems ?? items.some((i: CartItem) => !i.available),
  };
}

function normalizeOrderItem(i: any): OrderItem {
  const unitPrice = num(i.unitPrice ?? i.price ?? i.priceAtPurchase) ?? 0;
  const quantity = num(i.quantity) ?? 1;
  return {
    id: num(i.id),
    productId: num(i.productId ?? i.product?.id),
    productName: i.productName ?? i.product?.productName ?? "",
    slug: i.slug ?? i.productSlug ?? i.product?.slug,
    sku: i.sku ?? i.productSku ?? i.product?.sku,
    thumbnail: i.thumbnail ?? i.productThumbnail ?? i.product?.thumbnail ?? null,
    unitPrice,
    quantity,
    lineTotal: num(i.lineTotal ?? i.subtotal ?? i.totalPrice ?? i.amount) ?? unitPrice * quantity,
    flashSale: i.flashSale === true || (i.flashSale != null && typeof i.flashSale === "object"),
  };
}

function normalizeHistory(h: any): OrderHistory {
  return {
    status: h.status ?? h.toStatus ?? h.newStatus,
    fromStatus: h.fromStatus ?? h.oldStatus ?? null,
    note: h.note ?? null,
    changedBy: h.changedBy ?? h.changedByUsername ?? h.createdBy ?? null,
    createdAt: h.createdAt ?? h.changedAt,
  };
}

export function normalizeOrder(o: any): Order {
  const items = (o.items ?? o.orderItems ?? o.details ?? []).map(normalizeOrderItem);
  const subtotal = num(o.subtotal ?? o.itemsTotal ?? o.totalItemsPrice) ?? items.reduce((s: number, i: OrderItem) => s + i.lineTotal, 0);
  const shippingFee = num(o.shippingFee ?? o.shipFee) ?? 0;
  const discountAmount = num(o.discountAmount ?? o.discount) ?? 0;
  const history = (o.statusHistory ?? o.histories ?? o.history ?? o.statusHistories ?? []).map(normalizeHistory);
  history.sort((a: OrderHistory, b: OrderHistory) => (a.createdAt ?? "").localeCompare(b.createdAt ?? ""));
  return {
    id: o.id,
    code: o.orderCode ?? o.code ?? o.orderNumber ?? `#${o.id}`,
    status: o.status ?? o.orderStatus,
    paymentMethod: o.paymentMethod,
    paymentStatus: o.paymentStatus,
    receiverName: o.receiverName,
    phone: o.phone ?? o.receiverPhone,
    address: o.address ?? o.shippingAddress,
    note: o.note,
    customer: o.username ?? o.customerUsername ?? o.user?.username ?? o.customer?.username,
    userId: num(o.userId ?? o.user?.id),
    subtotal,
    couponCode: o.couponCode ?? null,
    discountAmount,
    shippingFee,
    total: num(o.totalPrice ?? o.total ?? o.totalAmount ?? o.grandTotal) ?? subtotal - discountAmount + shippingFee,
    itemCount: num(o.itemCount ?? o.totalQuantity) ?? (items.length ? items.reduce((s: number, i: OrderItem) => s + i.quantity, 0) : undefined),
    createdAt: o.createdAt ?? o.orderDate,
    shipment: o.shipment?.trackingCode ? o.shipment : null,
    items,
    history,
  };
}

function normalizeInventory(i: any): Inventory {
  const quantity = num(i?.quantity ?? i?.onHand) ?? 0;
  const reservedQuantity = num(i?.reservedQuantity ?? i?.reserved) ?? 0;
  return {
    productId: num(i?.productId),
    quantity,
    reservedQuantity,
    availableQuantity: num(i?.availableQuantity ?? i?.available) ?? quantity - reservedQuantity,
    updatedAt: i?.updatedAt,
  };
}

function normalizePage<T>(page: any, fn: (x: any) => T): Page<T> {
  return { ...page, content: (page?.content ?? []).map(fn) };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

// ---- api -------------------------------------------------------------------

const cartCall = async (path: string, method = "GET", body?: unknown) =>
  normalizeCart(await api<unknown>(`/cart${path}`, { method, body, auth: true }));

export const cartApi = {
  get: () => cartCall(""),
  add: (productId: number, quantity: number) => cartCall("/items", "POST", { productId, quantity }),
  update: (productId: number, quantity: number) => cartCall(`/items/${productId}`, "PATCH", { quantity }),
  remove: (productId: number) => cartCall(`/items/${productId}`, "DELETE"),
  clear: () => api<void>("/cart", { method: "DELETE", auth: true }),
};

export const orderApi = {
  place: async (body: CheckoutRequest) =>
    normalizeOrder(await api<unknown>("/orders", { method: "POST", body, auth: true })),
  mine: async (page: number, size = 10) =>
    normalizePage(
      await api<Page<unknown>>(`/orders${qs({ page, size, sort: "createdAt,desc" })}`, { auth: true }),
      normalizeOrder,
    ),
  mineById: async (id: number | string) => normalizeOrder(await api<unknown>(`/orders/${id}`, { auth: true })),
  cancelMine: async (id: number, reason?: string) =>
    api<unknown>(`/orders/${id}/cancel`, { method: "POST", body: reason ? { reason } : {}, auth: true }),

  /** All filters optional and combinable; from/to are order dates (yyyy-MM-dd), inclusive. */
  searchAdmin: async (q: AdminOrderQuery) =>
    normalizePage(
      await api<Page<unknown>>(
        `/admin/orders${qs({
          keyword: q.keyword,
          status: q.status,
          paymentStatus: q.paymentStatus,
          paymentMethod: q.paymentMethod,
          from: q.from,
          to: q.to,
          page: q.page,
          size: q.size ?? 20,
          sort: "createdAt,desc",
        })}`,
        { auth: true },
      ),
      normalizeOrder,
    ),
  byIdAdmin: async (id: number | string) => normalizeOrder(await api<unknown>(`/admin/orders/${id}`, { auth: true })),
  setStatus: async (id: number, status: OrderStatus, note?: string) =>
    api<unknown>(`/admin/orders/${id}/status`, {
      method: "PATCH",
      body: { status, ...(note ? { note } : {}) },
      auth: true,
    }),
  /** Sends the whole pair; only while CONFIRMED / SHIPPING. Setting it while SHIPPING emails the customer again. */
  setShipment: (id: number, carrier: Carrier, trackingCode: string) =>
    api<unknown>(`/admin/orders/${id}/shipment`, { method: "PUT", body: { carrier, trackingCode }, auth: true }),
  /** Works in any order status, so a wrong code never blocks its real order. */
  removeShipment: (id: number) => api<void>(`/admin/orders/${id}/shipment`, { method: "DELETE", auth: true }),
};

const gatewayPath = (m: OnlineMethod) => m.toLowerCase();

export const paymentApi = {
  /** Same link is returned while it is still valid (15 min), so retrying never double-charges. */
  link: (method: OnlineMethod, orderId: number) =>
    api<PaymentLink>(`/orders/${orderId}/payments/${gatewayPath(method)}`, { method: "POST", auth: true }),
  /** Forward the gateway's return query string untouched — the server verifies its signature. */
  verifyReturn: (method: OnlineMethod, search: string) =>
    api<PaymentResult>(`/payments/${gatewayPath(method)}/return${search.startsWith("?") ? search : `?${search}`}`),
};

export const inventoryApi = {
  get: async (productId: number) =>
    normalizeInventory(await api<unknown>(`/admin/inventory/${productId}`, { auth: true })),
  import: async (productId: number, quantity: number, note?: string) =>
    normalizeInventory(
      await api<unknown>(`/admin/inventory/${productId}/import`, {
        method: "POST",
        body: { quantity, ...(note ? { note } : {}) },
        auth: true,
      }),
    ),
  /** Newest first (fixed order). Reservations are not stock movements, so they are not listed. */
  history: (q: StockHistoryQuery) =>
    api<Page<StockTransaction>>(
      `/admin/inventory/transactions${qs({ productId: q.productId, type: q.type, from: q.from, to: q.to, page: q.page, size: q.size ?? 20 })}`,
      { auth: true },
    ),
  adjust: async (productId: number, delta: number, note: string) =>
    normalizeInventory(
      await api<unknown>(`/admin/inventory/${productId}/adjust`, {
        method: "POST",
        body: { delta, note },
        auth: true,
      }),
    ),
};

// ---- helpers ---------------------------------------------------------------

export function estimateShipping(subtotal: number): number {
  return subtotal >= FREE_SHIP_THRESHOLD || subtotal === 0 ? 0 : SHIPPING_FEE;
}

export function formatDateTime(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" });
}
