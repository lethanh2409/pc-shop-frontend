import { api } from "./api";
import { normalizeProduct, qs } from "./catalog";
import type { Product } from "./catalog";
import type { Page } from "./types";

/** One email per subscription: the product leaves the list once the email is sent. */
export const stockAlertApi = {
  list: async (page: number, size = 20): Promise<Page<Product>> => {
    const p = await api<Page<unknown>>(`/stock-alerts${qs({ page, size })}`, { auth: true });
    return { ...p, content: p.content.map(normalizeProduct) };
  },
  subscribe: (productId: number) => api<void>(`/stock-alerts/${productId}`, { method: "PUT", auth: true }),
  unsubscribe: (productId: number) => api<void>(`/stock-alerts/${productId}`, { method: "DELETE", auth: true }),
  /** There is no per-product lookup, so walk the list. */
  isSubscribed: async (productId: number): Promise<boolean> => {
    for (let page = 0; ; page++) {
      const p = await stockAlertApi.list(page, 100);
      if (p.content.some((x) => x.id === productId)) return true;
      if (!(page + 1 < p.totalPages)) return false;
    }
  },
};
