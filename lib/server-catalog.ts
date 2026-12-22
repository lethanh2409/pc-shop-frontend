import "server-only";
import { cacheLife } from "next/cache";
import { normalizeProduct } from "./catalog";
import type { Product } from "./catalog";

/**
 * Catalog reads for Server Components (product page metadata, JSON-LD, sitemap).
 * The browser goes through the /api rewrite; on the server we call the backend
 * directly. Results are cached ("use cache") so a crawler hitting many pages
 * does not turn into one backend query per request.
 */
const BACKEND_URL = (process.env.BACKEND_URL ?? "http://localhost:2409").replace(/\/+$/, "");

class BackendUnavailable extends Error {}

async function getJson<T>(path: string): Promise<T | null> {
  let res: Response;
  try {
    res = await fetch(`${BACKEND_URL}/api/v1${path}`, { headers: { Accept: "application/json" } });
  } catch {
    throw new BackendUnavailable(`backend unreachable: ${path}`);
  }
  if (res.status === 404) return null;
  if (!res.ok) throw new BackendUnavailable(`backend ${res.status}: ${path}`);
  const body = (await res.json()) as { data: T };
  return body.data;
}

/**
 * Product by slug: the product, `null` when it does not exist (404), or
 * `undefined` when the backend could not answer. Errors are not cached: only a
 * successful answer is stored, so a backend restart does not pin an empty page.
 */
export async function findProductBySlug(slug: string): Promise<Product | null | undefined> {
  try {
    return await cachedProductBySlug(slug);
  } catch (err) {
    if (err instanceof BackendUnavailable) return undefined;
    throw err;
  }
}

async function cachedProductBySlug(slug: string): Promise<Product | null> {
  "use cache";
  // Price and stock change; the client refetches on mount anyway, so the
  // server copy only has to be fresh enough for crawlers and first paint.
  cacheLife("minutes");
  const raw = await getJson<unknown>(`/products/${encodeURIComponent(slug)}`);
  return raw ? normalizeProduct(raw) : null;
}

export interface SitemapProduct {
  slug: string;
}

/** Every active product's slug, for sitemap.xml. Empty when the backend is down. */
export async function listProductSlugs(): Promise<SitemapProduct[]> {
  try {
    return await cachedProductSlugs();
  } catch (err) {
    if (err instanceof BackendUnavailable) return [];
    throw err;
  }
}

async function cachedProductSlugs(): Promise<SitemapProduct[]> {
  "use cache";
  cacheLife("hours");
  const size = 200;
  const out: SitemapProduct[] = [];
  for (let page = 0; page < 100; page++) {
    const data = await getJson<{ content: { slug: string }[]; totalPages: number }>(
      `/products?page=${page}&size=${size}&sort=id,asc`,
    );
    if (!data) break;
    out.push(...data.content.filter((p) => p.slug).map((p) => ({ slug: p.slug })));
    if (page + 1 >= data.totalPages) break;
  }
  return out;
}
