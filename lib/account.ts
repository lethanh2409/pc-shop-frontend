import { api } from "./api";
import { normalizeProduct, qs } from "./catalog";
import type { Product } from "./catalog";
import type { Page } from "./types";

/* eslint-disable @typescript-eslint/no-explicit-any */
const num = (v: any): number | undefined => (v === null || v === undefined || v === "" ? undefined : Number(v));

// ---- addresses -------------------------------------------------------------

export const MAX_ADDRESSES = 10;

export interface Address {
  id: number;
  receiverName: string;
  phone: string;
  province: string;
  ward: string;
  detail: string;
  fullAddress: string;
  isDefault: boolean;
}

export type AddressInput = Omit<Address, "id" | "fullAddress" | "isDefault"> & { isDefault?: boolean };

const normalizeAddress = (a: any): Address => ({
  ...a,
  fullAddress: a.fullAddress ?? [a.detail, a.ward, a.province].filter(Boolean).join(", "),
  isDefault: !!(a.isDefault ?? a.default),
});

export const addressApi = {
  list: async () => (await api<unknown[]>("/addresses", { auth: true })).map(normalizeAddress),
  create: async (body: AddressInput) =>
    normalizeAddress(await api<unknown>("/addresses", { method: "POST", body, auth: true })),
  update: async (id: number, body: Partial<AddressInput>) =>
    normalizeAddress(await api<unknown>(`/addresses/${id}`, { method: "PATCH", body, auth: true })),
  setDefault: (id: number) => api<unknown>(`/addresses/${id}/default`, { method: "PUT", auth: true }),
  remove: (id: number) => api<void>(`/addresses/${id}`, { method: "DELETE", auth: true }),
};

// ---- wishlist --------------------------------------------------------------

export const wishlistApi = {
  list: async (page: number, size = 20): Promise<Page<Product>> => {
    const p = await api<Page<unknown>>(`/wishlist${qs({ page, size })}`, { auth: true });
    return { ...p, content: p.content.map(normalizeProduct) };
  },
  add: (productId: number) => api<void>(`/wishlist/${productId}`, { method: "PUT", auth: true }),
  remove: (productId: number) => api<void>(`/wishlist/${productId}`, { method: "DELETE", auth: true }),
};

// ---- coupons ---------------------------------------------------------------

export interface CouponPreview {
  code: string;
  subtotal: number;
  discountAmount: number;
  subtotalAfterDiscount: number;
}

export type CouponType = "PERCENT" | "FIXED";

export interface Coupon {
  id: number;
  code: string;
  type: CouponType;
  value: number;
  startDate: string;
  endDate: string;
  remainingUses: number;
  status: "ACTIVE" | "INACTIVE";
  maxDiscountAmount: number | null;
  minOrderValue: number | null;
  createdAt?: string;
}

export interface CouponInput {
  code?: string;
  type?: CouponType;
  value?: number;
  startDate?: string;
  endDate?: string;
  quantity?: number;
  maxDiscountAmount?: number;
  minOrderValue?: number;
  clearMaxDiscountAmount?: boolean;
  clearMinOrderValue?: boolean;
}

const normalizeCoupon = (c: any): Coupon => ({
  ...c,
  value: Number(c.value),
  remainingUses: Number(c.remainingUses ?? c.quantity ?? 0),
  maxDiscountAmount: num(c.maxDiscountAmount) ?? null,
  minOrderValue: num(c.minOrderValue) ?? null,
});

export const couponApi = {
  preview: async (code: string): Promise<CouponPreview> => {
    const p = await api<any>(`/coupons/${encodeURIComponent(code)}/preview`, { auth: true });
    return {
      code: p.code,
      subtotal: Number(p.subtotal),
      discountAmount: Number(p.discountAmount),
      subtotalAfterDiscount: Number(p.subtotalAfterDiscount),
    };
  },
  search: async (status: string, page: number, size = 20): Promise<Page<Coupon>> => {
    const p = await api<Page<unknown>>(`/admin/coupons${qs({ status, page, size, sort: "createdAt,desc" })}`, { auth: true });
    return { ...p, content: p.content.map(normalizeCoupon) };
  },
  create: (body: CouponInput) => api<unknown>("/admin/coupons", { method: "POST", body, auth: true }),
  update: (id: number, body: CouponInput) => api<unknown>(`/admin/coupons/${id}`, { method: "PATCH", body, auth: true }),
  setActive: (id: number, active: boolean) =>
    api<void>(`/admin/coupons/${id}/${active ? "activate" : "deactivate"}`, { method: "PATCH", auth: true }),
};

/** Display state; the backend keeps status ACTIVE after endDate passes. */
export function couponState(c: Coupon, now = new Date()): { label: string; cls: string } {
  if (c.status !== "ACTIVE") return { label: "Đã tắt", cls: "bg-muted/15 text-muted" };
  if (new Date(c.endDate) < now) return { label: "Hết hạn", cls: "bg-muted/15 text-muted" };
  if (new Date(c.startDate) > now) return { label: "Chưa bắt đầu", cls: "bg-blue-500/15 text-blue-600 dark:text-blue-400" };
  if (c.remainingUses <= 0) return { label: "Hết lượt", cls: "bg-amber-500/15 text-amber-600 dark:text-amber-400" };
  return { label: "Đang chạy", cls: "bg-success/15 text-success" };
}

// ---- reviews ---------------------------------------------------------------

export interface Review {
  id: number;
  productId: number;
  reviewerName: string;
  rating: number;
  comment?: string | null;
  imageUrls: string[];
  createdAt?: string;
}

export interface RatingSummary {
  averageRating: number | null;
  totalReviews: number;
  countByStar: Record<1 | 2 | 3 | 4 | 5, number>;
}

export interface ReviewInput {
  productId?: number;
  rating?: number;
  comment?: string;
  imageUrls?: string[];
}

const normalizeReview = (r: any): Review => ({ ...r, imageUrls: r.imageUrls ?? [] });

export const reviewApi = {
  list: async (productId: number, page: number, size = 5): Promise<Page<Review>> => {
    const p = await api<Page<unknown>>(`/products/${productId}/reviews${qs({ page, size, sort: "createdAt,desc" })}`);
    return { ...p, content: p.content.map(normalizeReview) };
  },
  summary: async (productId: number): Promise<RatingSummary> => {
    const s = await api<any>(`/products/${productId}/rating-summary`);
    const by = s.countByStar ?? {};
    return {
      averageRating: num(s.averageRating) ?? null,
      totalReviews: Number(s.totalReviews ?? 0),
      countByStar: { 5: +by[5] || 0, 4: +by[4] || 0, 3: +by[3] || 0, 2: +by[2] || 0, 1: +by[1] || 0 },
    };
  },
  create: async (orderId: number, body: ReviewInput) =>
    normalizeReview(await api<unknown>(`/orders/${orderId}/reviews`, { method: "POST", body, auth: true })),
  update: async (id: number, body: ReviewInput) =>
    normalizeReview(await api<unknown>(`/reviews/${id}`, { method: "PATCH", body, auth: true })),
  remove: (id: number) => api<void>(`/reviews/${id}`, { method: "DELETE", auth: true }),
  adminRemove: (id: number) => api<void>(`/admin/reviews/${id}`, { method: "DELETE", auth: true }),
};

/**
 * The API doesn't say which reviews are mine, so remember the reviews this
 * browser created (order+product → review) to offer edit/delete later.
 */
const MY_REVIEWS_KEY = "pcshop.myReviews";
export const myReviews = {
  all(): Record<string, Review> {
    try {
      return JSON.parse(localStorage.getItem(MY_REVIEWS_KEY) ?? "{}");
    } catch {
      return {};
    }
  },
  get(orderId: number, productId: number): Review | undefined {
    return this.all()[`${orderId}:${productId}`];
  },
  set(orderId: number, productId: number, review: Review | null) {
    try {
      const all = this.all();
      if (review) all[`${orderId}:${productId}`] = review;
      else delete all[`${orderId}:${productId}`];
      localStorage.setItem(MY_REVIEWS_KEY, JSON.stringify(all));
    } catch {}
  },
};

// ---- banners ---------------------------------------------------------------

export interface Banner {
  id: number;
  title: string;
  image: string;
  link?: string | null;
  sortOrder: number;
  status: "ACTIVE" | "INACTIVE";
}

export interface BannerInput {
  title?: string;
  image?: string;
  link?: string;
  clearLink?: boolean;
  sortOrder?: number;
}

export const bannerApi = {
  active: () => api<Banner[]>("/banners"),
  search: (page: number, size = 20) =>
    api<Page<Banner>>(`/admin/banners${qs({ page, size, sort: "sortOrder,asc" })}`, { auth: true }),
  create: (body: BannerInput) => api<Banner>("/admin/banners", { method: "POST", body, auth: true }),
  update: (id: number, body: BannerInput) => api<Banner>(`/admin/banners/${id}`, { method: "PATCH", body, auth: true }),
  setActive: (id: number, active: boolean) =>
    api<void>(`/admin/banners/${id}/${active ? "activate" : "deactivate"}`, { method: "PATCH", auth: true }),
  remove: (id: number) => api<void>(`/admin/banners/${id}`, { method: "DELETE", auth: true }),
};
/* eslint-enable @typescript-eslint/no-explicit-any */

/** Banner/redirect links: same-site paths or http(s) URLs only. */
export const isSafeLink = (link: string) => /^\/(?!\/)/.test(link) || /^https?:\/\//i.test(link);
