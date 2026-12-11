import type { Metadata } from "next";
import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import type { Product } from "@/lib/catalog";
import { findProductBySlug } from "@/lib/server-catalog";
import { BASE_OPEN_GRAPH, jsonLd } from "@/lib/seo";
import { SITE_NAME, absoluteUrl } from "@/lib/site";
import { ProductDetail } from "./product-detail";

/** Plain-text summary for meta description: first ~160 chars of the description, cut on a word. */
function summarize(p: Product): string {
  const text = (p.description ?? "").replace(/\s+/g, " ").trim();
  const base = text || `${p.productName}${p.brandName ? ` chính hãng ${p.brandName}` : ""}, giá tốt tại ${SITE_NAME}.`;
  if (base.length <= 160) return base;
  return `${base.slice(0, 157).replace(/\s+\S*$/, "")}…`;
}

export async function generateMetadata({ params }: PageProps<"/products/[slug]">): Promise<Metadata> {
  const slug = decodeURIComponent((await params).slug);
  const p = await findProductBySlug(slug);
  if (p === null) return { title: "Không tìm thấy sản phẩm", robots: { index: false } };
  if (p === undefined) return { title: "Sản phẩm" }; // backend down: the client page retries

  const path = `/products/${encodeURIComponent(p.slug)}`;
  const description = summarize(p);
  const images = [p.thumbnail, ...p.imageUrls].filter((u): u is string => !!u);
  return {
    title: p.productName,
    description,
    alternates: { canonical: path },
    openGraph: {
      ...BASE_OPEN_GRAPH,
      title: p.productName,
      description,
      url: path,
      ...(images.length ? { images: images.slice(0, 4).map((url) => ({ url, alt: p.productName })) } : {}),
    },
    twitter: { card: "summary_large_image", title: p.productName, description },
  };
}

/** schema.org Product + BreadcrumbList, so search results can show price, stock and the category path. */
function productJsonLd(p: Product) {
  const url = absoluteUrl(`/products/${encodeURIComponent(p.slug)}`);
  const images = [p.thumbnail, ...p.imageUrls].filter((u): u is string => !!u);
  const price = p.flashSale?.salePrice ?? p.finalPrice;
  const crumbs = [
    { name: "Trang chủ", url: absoluteUrl("/") },
    { name: "Sản phẩm", url: absoluteUrl("/products") },
    ...(p.categoryName && p.categoryId
      ? [{ name: p.categoryName, url: absoluteUrl(`/products?categoryId=${p.categoryId}`) }]
      : []),
    { name: p.productName, url },
  ];
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Product",
        "@id": `${url}#product`,
        name: p.productName,
        sku: p.sku,
        url,
        ...(images.length ? { image: images } : {}),
        ...(p.description ? { description: summarize(p) } : {}),
        ...(p.brandName ? { brand: { "@type": "Brand", name: p.brandName } } : {}),
        ...(p.categoryName ? { category: p.categoryName } : {}),
        additionalProperty: p.specifications.map((s) => ({
          "@type": "PropertyValue",
          name: s.specKey,
          value: s.unit ? `${s.value} ${s.unit}` : s.value,
        })),
        offers: {
          "@type": "Offer",
          url,
          priceCurrency: "VND",
          price: price.toFixed(0),
          availability:
            p.status === "OUT_OF_STOCK" ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
          itemCondition: "https://schema.org/NewCondition",
          seller: { "@id": absoluteUrl("/#organization") },
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: c.url })),
      },
    ],
  };
}

/**
 * Fetches the product on the server so the first HTML already holds the
 * product (crawlers, link previews, no spinner → no layout shift), then hands
 * it to the client view, which keeps refreshing it in the browser.
 */
async function ProductSection({ params }: { params: PageProps<"/products/[slug]">["params"] }) {
  const slug = decodeURIComponent((await params).slug);
  const product = await findProductBySlug(slug);
  return (
    <>
      {product && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(productJsonLd(product)) }} />
      )}
      <ProductDetail key={slug} initial={product} />
    </>
  );
}

export default function ProductPage({ params }: PageProps<"/products/[slug]">) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <Suspense
        fallback={
          <div className="grid min-h-[50vh] place-items-center text-muted">
            <Spinner className="h-6 w-6" />
          </div>
        }
      >
        <ProductSection params={params} />
      </Suspense>
    </div>
  );
}
