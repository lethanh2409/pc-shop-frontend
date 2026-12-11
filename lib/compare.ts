import { api } from "./api";
import { normalizeProduct } from "./catalog";
import type { Product } from "./catalog";

// ---- selection (pure functions: easy to unit test, no React, no storage) ----

/** Same limits as the backend (ProductServiceImpl.MIN_COMPARE / MAX_COMPARE). */
export const MIN_COMPARE = 2;
export const MAX_COMPARE = 4;

/** What the compare bar needs to draw a product without asking the API again. */
export interface CompareItem {
  id: number;
  slug: string;
  productName: string;
  thumbnail?: string | null;
  categoryName?: string;
}

export type AddResult =
  | { ok: true; items: CompareItem[] }
  | { ok: false; reason: "full" | "duplicate"; items: CompareItem[] };

export function addItem(items: CompareItem[], item: CompareItem): AddResult {
  if (items.some((x) => x.id === item.id)) return { ok: false, reason: "duplicate", items };
  if (items.length >= MAX_COMPARE) return { ok: false, reason: "full", items };
  return { ok: true, items: [...items, item] };
}

export function removeItem(items: CompareItem[], id: number): CompareItem[] {
  return items.filter((x) => x.id !== id);
}

export function toCompareItem(p: Pick<Product, "id" | "slug" | "productName" | "thumbnail" | "categoryName">): CompareItem {
  return { id: p.id, slug: p.slug, productName: p.productName, thumbnail: p.thumbnail, categoryName: p.categoryName };
}

/** "?ids=3,1" → [3, 1]; drops junk and duplicates, keeps the order. */
export function parseIds(raw: string | null): number[] {
  if (!raw) return [];
  const ids = raw
    .split(",")
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n > 0);
  return [...new Set(ids)].slice(0, MAX_COMPARE);
}

/** Restores the saved list; anything malformed (old format, edited by hand) gives an empty list. */
export function parseStored(raw: string | null): CompareItem[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data
      .filter((x): x is CompareItem => typeof x?.id === "number" && typeof x?.slug === "string")
      .slice(0, MAX_COMPARE);
  } catch {
    return [];
  }
}

// ---- API ---------------------------------------------------------------------

export interface SpecRow {
  specTemplateId: number;
  specKey: string;
  unit?: string | null;
  /** One value per product, same order as `products`; null = this product has no such spec. */
  values: (string | null)[];
  /** The products do not all share the same value. */
  different: boolean;
}

export interface Comparison {
  products: Product[];
  specs: SpecRow[];
}

export const compareApi = {
  get: async (ids: number[]): Promise<Comparison> => {
    const res = await api<{ products: unknown[]; specs: SpecRow[] }>(`/products/compare?ids=${ids.join(",")}`);
    return { products: res.products.map(normalizeProduct), specs: res.specs };
  },
};

/** The rows to show: every row, or only those where the products differ. */
export function visibleRows(specs: SpecRow[], onlyDifferences: boolean): SpecRow[] {
  return onlyDifferences ? specs.filter((r) => r.different) : specs;
}

export function formatSpecValue(value: string | null, unit?: string | null): string {
  if (value === null || value === "") return "—";
  return unit ? `${value} ${unit}` : value;
}
