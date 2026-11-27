import { api } from "./api";
import { normalizeProduct, qs } from "./catalog";
import type { Product } from "./catalog";
import type { Page } from "./types";

// ---- types -----------------------------------------------------------------

export type FlashSaleState = "UPCOMING" | "RUNNING" | "ENDED" | "INACTIVE";

export interface FlashSaleItem {
  id: number;
  product: Product;
  regularPrice: number;
  salePrice: number;
  discountPercent: number;
  quantityLimit: number;
  soldQuantity: number;
  remainingQuantity: number;
  perUserLimit: number | null;
}

export interface FlashSale {
  id: number;
  name: string;
  description?: string | null;
  startsAt: string;
  endsAt: string;
  status?: "ACTIVE" | "INACTIVE";
  state: FlashSaleState;
  itemCount: number;
  items: FlashSaleItem[];
}

/** Flash-sale info attached to a product (product detail / cart). */
export interface ProductFlash {
  flashSaleId?: number;
  name?: string;
  salePrice: number;
  regularPrice?: number;
  discountPercent?: number;
  startsAt?: string;
  endsAt?: string;
  state?: FlashSaleState;
  quantityLimit?: number;
  soldQuantity?: number;
  remainingQuantity?: number;
  perUserLimit?: number | null;
}

export interface FlashSaleInput {
  name?: string;
  description?: string;
  startsAt?: string;
  endsAt?: string;
}

export interface FlashSaleItemInput {
  productId?: number;
  salePrice: number;
  quantityLimit: number;
  perUserLimit: number | null;
}

export const FLASH_STATE: Record<FlashSaleState, { label: string; className: string }> = {
  RUNNING: { label: "Đang diễn ra", className: "bg-primary/15 text-primary" },
  UPCOMING: { label: "Sắp diễn ra", className: "bg-blue-500/15 text-blue-600 dark:text-blue-400" },
  ENDED: { label: "Đã kết thúc", className: "bg-muted/15 text-muted" },
  INACTIVE: { label: "Đã tắt", className: "bg-amber-500/15 text-amber-600 dark:text-amber-400" },
};

// ---- normalizers -----------------------------------------------------------

/* eslint-disable @typescript-eslint/no-explicit-any */
const n = (v: any) => (v === null || v === undefined || v === "" ? 0 : Number(v));
const nn = (v: any) => (v === null || v === undefined || v === "" ? null : Number(v));

function normalizeItem(i: any): FlashSaleItem {
  const product = normalizeProduct(i.product ?? { id: i.productId, productName: i.productName, slug: i.slug, thumbnail: i.thumbnail });
  const regularPrice = n(i.regularPrice ?? product.finalPrice);
  const salePrice = n(i.salePrice);
  const quantityLimit = n(i.quantityLimit);
  const soldQuantity = n(i.soldQuantity);
  return {
    id: i.id,
    product,
    regularPrice,
    salePrice,
    discountPercent: n(i.discountPercent ?? (regularPrice ? Math.round((1 - salePrice / regularPrice) * 100) : 0)),
    quantityLimit,
    soldQuantity,
    remainingQuantity: n(i.remainingQuantity ?? Math.max(0, quantityLimit - soldQuantity)),
    perUserLimit: nn(i.perUserLimit),
  };
}

export function normalizeFlashSale(s: any): FlashSale {
  const items = (s.items ?? []).map(normalizeItem);
  return {
    id: s.id,
    name: s.name ?? "",
    description: s.description ?? null,
    startsAt: s.startsAt,
    endsAt: s.endsAt,
    status: s.status,
    state: s.state ?? (s.status === "INACTIVE" ? "INACTIVE" : "UPCOMING"),
    itemCount: n(s.itemCount ?? items.length),
    items,
  };
}

/** Accepts whatever shape the product/cart DTO uses for its `flashSale` field. */
export function normalizeProductFlash(f: any): ProductFlash | null {
  if (!f || typeof f !== "object" || f.salePrice == null) return null;
  return {
    flashSaleId: nn(f.flashSaleId ?? f.id) ?? undefined,
    name: f.name ?? f.flashSaleName,
    salePrice: n(f.salePrice),
    regularPrice: nn(f.regularPrice) ?? undefined,
    discountPercent: nn(f.discountPercent) ?? undefined,
    startsAt: f.startsAt,
    endsAt: f.endsAt,
    state: f.state,
    quantityLimit: nn(f.quantityLimit) ?? undefined,
    soldQuantity: nn(f.soldQuantity) ?? undefined,
    remainingQuantity: nn(f.remainingQuantity) ?? undefined,
    perUserLimit: nn(f.perUserLimit),
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

// ---- api -------------------------------------------------------------------

const admin = (path = "") => `/admin/flash-sales${path}`;

export const flashSaleApi = {
  /** Public: RUNNING + UPCOMING within 7 days, soonest first. Not cached. */
  storefront: async () => ((await api<unknown[]>("/flash-sales")) ?? []).map(normalizeFlashSale),

  search: async (page: number, size = 20) => {
    const p = await api<Page<unknown>>(admin(qs({ page, size })), { auth: true });
    return { ...p, content: p.content.map(normalizeFlashSale) };
  },
  get: async (id: number | string) => normalizeFlashSale(await api<unknown>(admin(`/${id}`), { auth: true })),
  create: async (body: FlashSaleInput) => normalizeFlashSale(await api<unknown>(admin(), { method: "POST", body, auth: true })),
  update: async (id: number, body: FlashSaleInput) =>
    normalizeFlashSale(await api<unknown>(admin(`/${id}`), { method: "PATCH", body, auth: true })),
  setActive: (id: number, active: boolean) =>
    api<unknown>(admin(`/${id}/${active ? "activate" : "deactivate"}`), { method: "PATCH", auth: true }),
  remove: (id: number) => api<void>(admin(`/${id}`), { method: "DELETE", auth: true }),

  addItem: async (saleId: number, body: FlashSaleItemInput) =>
    normalizeFlashSale(await api<unknown>(admin(`/${saleId}/items`), { method: "POST", body, auth: true })),
  /** PUT: send all three fields; perUserLimit null = unlimited. */
  updateItem: async (saleId: number, itemId: number, body: Omit<FlashSaleItemInput, "productId">) =>
    normalizeFlashSale(await api<unknown>(admin(`/${saleId}/items/${itemId}`), { method: "PUT", body, auth: true })),
  removeItem: (saleId: number, itemId: number) => api<unknown>(admin(`/${saleId}/items/${itemId}`), { method: "DELETE", auth: true }),
};

// ---- time ------------------------------------------------------------------

/** Server times are shop-local (Vietnam, UTC+7) without an offset. */
export function parseShopTime(s?: string): number {
  if (!s) return NaN;
  return new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s : `${s}+07:00`).getTime();
}

export function formatShopTime(s?: string): string {
  const t = parseShopTime(s);
  if (Number.isNaN(t)) return "—";
  return new Date(t).toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

/** { time: "20:00", date: "28/11" } in shop time, for compact slot labels. */
export function shopTimeParts(s?: string): { time: string; date: string } {
  const t = parseShopTime(s);
  if (Number.isNaN(t)) return { time: "—", date: "" };
  const d = new Date(t);
  const tz = "Asia/Ho_Chi_Minh";
  return {
    time: d.toLocaleTimeString("vi-VN", { timeZone: tz, hour: "2-digit", minute: "2-digit" }),
    date: d.toLocaleDateString("vi-VN", { timeZone: tz, day: "2-digit", month: "2-digit" }),
  };
}

/** Split ms into d/h/m/s for a countdown. */
export function splitDuration(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}
