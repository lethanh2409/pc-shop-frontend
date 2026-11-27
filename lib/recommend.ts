import { api } from "./api";
import { normalizeProduct, qs } from "./catalog";
import type { Product } from "./catalog";

export interface BestSeller {
  product: Product;
  soldQuantity: number;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
const list = (data: unknown): Product[] => ((data as any[]) ?? []).map(normalizeProduct);
/* eslint-enable @typescript-eslint/no-explicit-any */

/**
 * Public, cached ~10 min server-side; only buyable products (ACTIVE + in stock).
 * An empty array means "hide the section".
 */
export const recommendApi = {
  bestSellers: async (opts: { days?: number; limit?: number; categoryId?: number | string } = {}) =>
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ((await api<any[]>(`/recommendations/best-sellers${qs({ days: opts.days ?? 30, limit: opts.limit ?? 10, categoryId: opts.categoryId })}`)) ?? []).map(
      (x): BestSeller => ({ product: normalizeProduct(x.product ?? x), soldQuantity: Number(x.soldQuantity ?? 0) }),
    ),
  trending: async (limit = 10) => list(await api<unknown>(`/recommendations/trending${qs({ limit })}`)),
  related: async (productId: number, limit = 8) => list(await api<unknown>(`/products/${productId}/related${qs({ limit })}`)),
  boughtTogether: async (productId: number, limit = 6) =>
    list(await api<unknown>(`/products/${productId}/bought-together${qs({ limit })}`)),
};
