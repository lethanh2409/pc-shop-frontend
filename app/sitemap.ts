import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { listProductSlugs } from "@/lib/server-catalog";
import { absoluteUrl } from "@/lib/site";

/**
 * /sitemap.xml: the public storefront pages plus one entry per product.
 * Built per request (the backend is not reachable during `next build` in CI);
 * the product list itself is cached for an hour in lib/server-catalog.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();

  const pages: MetadataRoute.Sitemap = [
    { url: absoluteUrl("/"), changeFrequency: "daily", priority: 1 },
    { url: absoluteUrl("/products"), changeFrequency: "daily", priority: 0.9 },
    { url: absoluteUrl("/flash-sale"), changeFrequency: "hourly", priority: 0.8 },
    { url: absoluteUrl("/build"), changeFrequency: "weekly", priority: 0.7 },
    { url: absoluteUrl("/build/recommend"), changeFrequency: "weekly", priority: 0.7 },
  ];

  const products = (await listProductSlugs()).map(
    (p): MetadataRoute.Sitemap[number] => ({
      url: absoluteUrl(`/products/${encodeURIComponent(p.slug)}`),
      changeFrequency: "weekly",
      priority: 0.8,
    }),
  );

  return [...pages, ...products];
}
