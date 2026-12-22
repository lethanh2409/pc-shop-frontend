import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site";

/**
 * /robots.txt: keep crawlers on the storefront. Account, cart, checkout and
 * admin pages are per-user (empty for a bot) and the API is not content.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/build/recommend"],
      disallow: [
        "/api/",
        "/admin",
        "/account",
        "/cart",
        "/checkout",
        "/orders",
        "/returns",
        "/stock-alerts",
        "/wishlist",
        "/payment/",
        "/build/", // saved builds (/build/123); /build and /build/recommend are allowed below
      ],
    },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
