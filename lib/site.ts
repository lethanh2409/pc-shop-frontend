/**
 * Public origin of the shop, used for absolute URLs in metadata, sitemap.xml,
 * robots.txt and JSON-LD. Set NEXT_PUBLIC_SITE_URL in production
 * (e.g. https://pcshop.duckdns.org); localhost is only a dev fallback.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/+$/, "");

export const SITE_NAME = "PC Shop";

export const SITE_DESCRIPTION =
  "PC Shop: máy tính, linh kiện và phụ kiện chính hãng, giá tốt. Build PC theo nhu cầu, gợi ý cấu hình theo ngân sách.";

/** Absolute URL for a path on this site. */
export function absoluteUrl(path = "/"): string {
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}
