import { api } from "./api";
import type { Brand, Category, Page } from "./types";
import { normalizeProductFlash } from "./flash-sale";
import type { ProductFlash } from "./flash-sale";

// ---- types -----------------------------------------------------------------

export type ProductStatus = "ACTIVE" | "INACTIVE" | "OUT_OF_STOCK";
export type SpecDataType = "STRING" | "NUMBER" | "ENUM";

export interface SpecTemplate {
  id: number;
  specKey: string;
  unit?: string | null;
  dataType: SpecDataType;
  compatibilityKey?: boolean;
  sortOrder?: number;
}

export interface ProductSpec {
  specTemplateId?: number;
  specKey: string;
  unit?: string | null;
  value: string;
}

export interface Product {
  id: number;
  productName: string;
  slug: string;
  sku: string;
  description?: string | null;
  price: number;
  discountPrice: number | null;
  /** What the customer pays: discountPrice when on sale, else price. */
  finalPrice: number;
  thumbnail?: string | null;
  status: ProductStatus;
  stock?: number | null;
  categoryId?: number;
  categoryName?: string;
  brandId?: number;
  brandName?: string;
  imageUrls: string[];
  specifications: ProductSpec[];
  /** Flash sale the product is in (product detail only). */
  flashSale?: ProductFlash | null;
}

export interface ProductPayload {
  productName?: string;
  sku?: string;
  description?: string;
  price?: number;
  discountPrice?: number;
  clearDiscount?: boolean;
  thumbnail?: string;
  categoryId?: number;
  brandId?: number;
  imageUrls?: string[];
  specifications?: { specTemplateId: number; value: string }[];
}

export interface BrandPayload {
  brandName?: string;
  image?: string;
}

export interface CategoryPayload {
  parentId?: number | null;
  categoryName?: string;
  componentSlot?: string;
  description?: string;
  image?: string;
}

export interface SpecTemplatePayload {
  specKey?: string;
  unit?: string | null;
  dataType?: SpecDataType;
  compatibilityKey?: boolean;
  sortOrder?: number;
}

// ---- normalizers -----------------------------------------------------------
// Postman has no sample responses for these endpoints, so accept the common
// shapes a Spring DTO might use (flat ids or nested objects).

/* eslint-disable @typescript-eslint/no-explicit-any */
const num = (v: any): number | undefined => (v === null || v === undefined || v === "" ? undefined : Number(v));

export function normalizeCategory(c: any): Category {
  return {
    ...c,
    categoryName: c.categoryName ?? c.name,
    parentId: c.parentId ?? c.parent?.id ?? null,
  };
}

export function normalizeProduct(p: any): Product {
  const price = num(p.price) ?? 0;
  const discount = num(p.discountPrice) ?? null;
  const onSale = discount !== null && discount < price;
  const images: string[] = (p.imageUrls ?? p.images ?? [])
    .map((i: any) => (typeof i === "string" ? i : (i?.imageUrl ?? i?.url)))
    .filter(Boolean);
  const specs: ProductSpec[] = (p.specifications ?? p.specs ?? []).map((s: any) => ({
    specTemplateId: num(s.specTemplateId ?? s.templateId ?? s.specTemplate?.id),
    specKey: s.specKey ?? s.specTemplate?.specKey ?? s.key ?? "",
    unit: s.unit ?? s.specTemplate?.unit ?? null,
    value: String(s.value ?? s.specValue ?? ""),
  }));
  return {
    id: p.id,
    productName: p.productName ?? p.name,
    slug: p.slug,
    sku: p.sku,
    description: p.description,
    price,
    discountPrice: onSale ? discount : null,
    finalPrice: num(p.finalPrice) ?? (onSale ? discount! : price),
    thumbnail: p.thumbnail ?? images[0] ?? null,
    status: p.status ?? "ACTIVE",
    stock: num(p.stockQuantity ?? p.stock ?? p.quantity) ?? null,
    categoryId: num(p.categoryId ?? p.category?.id),
    categoryName: p.categoryName ?? p.category?.categoryName ?? p.category?.name,
    brandId: num(p.brandId ?? p.brand?.id),
    brandName: p.brandName ?? p.brand?.brandName ?? p.brand?.name,
    imageUrls: images,
    specifications: specs,
    flashSale: normalizeProductFlash(p.flashSale),
  };
}

function normalizePage<T>(page: any, fn: (x: any) => T): Page<T> {
  return { ...page, content: (page?.content ?? []).map(fn) };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/** Array values repeat the parameter (spec=a&spec=b). */
export function qs(params: Record<string, string | number | string[] | null | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (Array.isArray(v)) v.forEach((x) => sp.append(k, x));
    else if (v !== null && v !== undefined && v !== "") sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

// ---- brands ----------------------------------------------------------------

export const brandApi = {
  listAdmin: (page: number, size = 20) =>
    api<Page<Brand>>(`/admin/brands${qs({ page, size, sort: "id,desc" })}`, { auth: true }),
  create: (body: BrandPayload) => api<Brand>("/brands", { method: "POST", body, auth: true }),
  update: (id: number, body: BrandPayload) => api<Brand>(`/brands/${id}`, { method: "PATCH", body, auth: true }),
  setActive: (id: number, active: boolean) =>
    api<void>(`/brands/${id}/${active ? "activate" : "deactivate"}`, { method: "PATCH", auth: true }),
};

// ---- categories ------------------------------------------------------------

export const categoryApi = {
  listActive: async () => (await api<unknown[]>("/categories")).map(normalizeCategory),
  listAdmin: async (page: number, size = 20) =>
    normalizePage(
      await api<Page<unknown>>(`/admin/categories${qs({ page, size, sort: "id,desc" })}`, { auth: true }),
      normalizeCategory,
    ),
  create: (body: CategoryPayload) => api<Category>("/categories", { method: "POST", body, auth: true }),
  update: (id: number, body: CategoryPayload) =>
    api<Category>(`/categories/${id}`, { method: "PATCH", body, auth: true }),
  setActive: (id: number, active: boolean) =>
    api<void>(`/categories/${id}/${active ? "activate" : "deactivate"}`, { method: "PATCH", auth: true }),
};

// ---- spec templates --------------------------------------------------------

export const specApi = {
  list: async (categoryId: number) => {
    const list = await api<SpecTemplate[]>(`/categories/${categoryId}/spec-templates`);
    return [...list].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  },
  create: (categoryId: number, body: SpecTemplatePayload) =>
    api<SpecTemplate>(`/categories/${categoryId}/spec-templates`, { method: "POST", body, auth: true }),
  update: (categoryId: number, id: number, body: SpecTemplatePayload) =>
    api<SpecTemplate>(`/categories/${categoryId}/spec-templates/${id}`, { method: "PATCH", body, auth: true }),
  remove: (categoryId: number, id: number) =>
    api<void>(`/categories/${categoryId}/spec-templates/${id}`, { method: "DELETE", auth: true }),
};

// ---- products --------------------------------------------------------------

export interface ProductQuery {
  keyword?: string;
  categoryId?: string | number;
  brandId?: string | number;
  minPrice?: string | number;
  maxPrice?: string | number;
  /** "key:value" filters; need categoryId. See spec-filter helpers below. */
  spec?: string[];
  status?: string;
  page?: number;
  size?: number;
  sort?: string;
}

export interface Facets {
  brands: { id: number; name: string; count: number }[];
  /** Range of what customers pay; null when nothing matches. */
  price: { min: number; max: number } | null;
  specs: FacetSpec[];
}

export interface FacetSpec {
  specTemplateId: number;
  specKey: string;
  unit?: string | null;
  dataType: SpecDataType;
  values: { value: string; count: number }[];
}

export interface CompareRow {
  specTemplateId: number;
  specKey: string;
  unit?: string | null;
  /** One value per product, in product order; null when the product lacks it. */
  values: (string | null)[];
  different: boolean;
}

export const COMPARE_MIN = 2;
export const COMPARE_MAX = 4;

export const productApi = {
  /** Public: sidebar filters of a category. Each facet is counted without its own filter. */
  facets: async (q: Pick<ProductQuery, "keyword" | "categoryId" | "brandId" | "minPrice" | "maxPrice" | "spec">): Promise<Facets> => {
    const f = await api<Partial<Facets>>(`/products/facets${qs({ ...q })}`);
    return {
      brands: f.brands ?? [],
      price: f.price ? { min: Number(f.price.min), max: Number(f.price.max) } : null,
      specs: (f.specs ?? []).map((s) => ({ ...s, values: (s.values ?? []).map((v) => ({ value: String(v.value), count: Number(v.count) })) })),
    };
  },
  /** Public: 2–4 products of the same root category; columns follow the id order. */
  compare: async (ids: number[]): Promise<{ products: Product[]; specs: CompareRow[] }> => {
    const c = await api<{ products?: unknown[]; specs?: CompareRow[] }>(`/products/compare?ids=${ids.join(",")}`);
    return { products: (c.products ?? []).map(normalizeProduct), specs: c.specs ?? [] };
  },
  search: async (q: ProductQuery) =>
    normalizePage(await api<Page<unknown>>(`/products${qs({ ...q })}`), normalizeProduct),
  bySlug: async (slug: string) => normalizeProduct(await api<unknown>(`/products/${encodeURIComponent(slug)}`)),
  searchAdmin: async (q: ProductQuery) =>
    normalizePage(await api<Page<unknown>>(`/admin/products${qs({ ...q })}`, { auth: true }), normalizeProduct),
  byIdAdmin: async (id: number | string) =>
    normalizeProduct(await api<unknown>(`/admin/products/${id}`, { auth: true })),
  create: async (body: ProductPayload) =>
    normalizeProduct(await api<unknown>("/products", { method: "POST", body, auth: true })),
  update: async (id: number, body: ProductPayload) =>
    normalizeProduct(await api<unknown>(`/products/${id}`, { method: "PATCH", body, auth: true })),
  setActive: (id: number, active: boolean) =>
    api<void>(`/products/${id}/${active ? "activate" : "deactivate"}`, { method: "PATCH", auth: true }),
};

// ---- spec filters (spec=key:v1,v2 · NUMBER ranges: 8..16, 12.., ..8) -------

export type SpecFilters = Record<string, string[]>;

export function parseSpecFilters(params: string[]): SpecFilters {
  const out: SpecFilters = {};
  for (const p of params) {
    const i = p.indexOf(":");
    if (i <= 0) continue;
    const key = p.slice(0, i);
    const values = p.slice(i + 1).split(",").map((v) => v.trim()).filter(Boolean);
    if (values.length) out[key] = [...new Set([...(out[key] ?? []), ...values])];
  }
  return out;
}

export const formatSpecFilters = (f: SpecFilters): string[] =>
  Object.entries(f)
    .filter(([, v]) => v.length)
    .map(([k, v]) => `${k}:${v.join(",")}`);

/** "8..16" → "8 – 16", "12.." → "từ 12", "..8" → "đến 8". */
export function specValueLabel(v: string): string {
  if (!v.includes("..")) return v;
  const [a, b] = v.split("..");
  return a && b ? `${a} – ${b}` : a ? `từ ${a}` : `đến ${b}`;
}

// ---- formatting ------------------------------------------------------------

const vnd = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 });
export const formatPrice = (n: number) => vnd.format(n);

export function discountPercent(p: Product): number | null {
  if (p.discountPrice === null || p.price <= 0) return null;
  return Math.round((1 - p.discountPrice / p.price) * 100);
}
