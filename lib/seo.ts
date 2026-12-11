import type { Metadata } from "next";
import { SITE_NAME } from "./site";

/** Shared Open Graph fields. Child segments replace `openGraph` as a whole, so every page spreads this. */
export const BASE_OPEN_GRAPH = {
  siteName: SITE_NAME,
  locale: "vi_VN",
  type: "website",
  images: [{ url: "/og-default.png", width: 1200, height: 630, alt: SITE_NAME }],
} satisfies Metadata["openGraph"];

/**
 * Metadata for a public storefront page: title, description, canonical URL and
 * matching Open Graph / Twitter tags. Relative URLs resolve against
 * `metadataBase` (set in the root layout from NEXT_PUBLIC_SITE_URL).
 */
export function pageMetadata({
  title,
  description,
  path,
}: {
  title?: string;
  description: string;
  path: string;
}): Metadata {
  const ogTitle = title ? `${title} | ${SITE_NAME}` : SITE_NAME;
  return {
    ...(title ? { title } : {}),
    description,
    alternates: { canonical: path },
    openGraph: { ...BASE_OPEN_GRAPH, title: ogTitle, description, url: path },
    twitter: { card: "summary_large_image", title: ogTitle, description },
  };
}

/**
 * Serializes JSON-LD for a <script type="application/ld+json">. Escaping "<"
 * stops a product name or description containing "</script>" from closing the
 * tag early (stored XSS through catalog data).
 */
export function jsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
