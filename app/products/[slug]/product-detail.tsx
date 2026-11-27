"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError } from "@/lib/api";
import { discountPercent, formatPrice, productApi } from "@/lib/catalog";
import type { Product } from "@/lib/catalog";
import { useAsync } from "@/lib/use-async";
import { ProductCard } from "@/components/product-card";
import { Alert, RemoteImage, Spinner } from "@/components/ui";

export function ProductDetail() {
  const { slug } = useParams<{ slug: string }>();
  const { data: p, error, loading } = useAsync(`slug:${slug}`, () =>
    productApi.bySlug(decodeURIComponent(slug)).catch((err) => {
      if (err instanceof ApiError && err.status === 404) return null;
      throw err;
    }),
  );

  useEffect(() => {
    if (p) document.title = `${p.productName} | PC Shop`;
  }, [p]);

  if (loading) {
    return (
      <div className="grid min-h-[50vh] place-items-center text-muted">
        <Spinner className="h-6 w-6" />
      </div>
    );
  }
  if (error) return <Alert>{error}</Alert>;
  if (!p) {
    return (
      <div className="py-24 text-center">
        <p className="text-5xl font-extrabold text-primary">404</p>
        <h1 className="mt-3 text-xl font-bold">Không tìm thấy sản phẩm</h1>
        <p className="mt-2 text-muted">Sản phẩm có thể đã ngừng kinh doanh.</p>
        <Link href="/products" className="mt-6 inline-block font-semibold text-primary hover:underline">
          ← Xem sản phẩm khác
        </Link>
      </div>
    );
  }

  return <ProductView key={p.id} product={p} />;
}

function ProductView({ product: p }: { product: Product }) {
  const gallery = [p.thumbnail, ...p.imageUrls].filter((u, i, a): u is string => !!u && a.indexOf(u) === i);
  const [active, setActive] = useState(0);
  const pct = discountPercent(p);
  const soldOut = p.status === "OUT_OF_STOCK";

  return (
    <>
      <nav className="mb-5 flex flex-wrap items-center gap-1.5 text-sm text-muted" aria-label="Breadcrumb">
        <Link href="/" className="hover:text-primary">Trang chủ</Link>
        <span>/</span>
        <Link href="/products" className="hover:text-primary">Sản phẩm</Link>
        {p.categoryName && p.categoryId && (
          <>
            <span>/</span>
            <Link href={`/products?categoryId=${p.categoryId}`} className="hover:text-primary">
              {p.categoryName}
            </Link>
          </>
        )}
      </nav>

      <div className="grid gap-8 rounded-2xl border border-border bg-surface p-5 md:grid-cols-2 md:p-8">
        <div>
          <div className="overflow-hidden rounded-xl border border-border bg-white p-6">
            <RemoteImage src={gallery[active]} alt={p.productName} className="aspect-square w-full" />
          </div>
          {gallery.length > 1 && (
            <div className="mt-3 grid grid-cols-5 gap-2">
              {gallery.map((src, i) => (
                <button
                  key={src}
                  onClick={() => setActive(i)}
                  aria-label={`Ảnh ${i + 1}`}
                  className={`overflow-hidden rounded-lg border-2 bg-white p-1 transition ${
                    i === active ? "border-primary" : "border-border hover:border-primary/50"
                  }`}
                >
                  <RemoteImage src={src} alt="" className="aspect-square w-full" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col">
          {p.brandName && (
            <Link
              href={p.brandId ? `/products?brandId=${p.brandId}` : "/products"}
              className="text-sm font-semibold uppercase tracking-wide text-primary hover:underline"
            >
              {p.brandName}
            </Link>
          )}
          <h1 className="mt-1 text-2xl font-bold leading-tight sm:text-3xl">{p.productName}</h1>
          <p className="mt-2 text-sm text-muted">
            Mã SP: <span className="font-medium text-foreground">{p.sku}</span>
            <span className="mx-2">·</span>
            {soldOut ? (
              <span className="font-semibold text-amber-600 dark:text-amber-400">Tạm hết hàng</span>
            ) : (
              <span className="font-semibold text-success">Còn hàng</span>
            )}
          </p>

          <div className="mt-5 rounded-xl bg-surface-muted p-5">
            <div className="flex flex-wrap items-baseline gap-3">
              <span className="text-3xl font-extrabold text-primary tabular-nums">{formatPrice(p.finalPrice)}</span>
              {p.discountPrice !== null && (
                <>
                  <span className="text-lg text-muted line-through tabular-nums">{formatPrice(p.price)}</span>
                  {pct !== null && pct > 0 && (
                    <span className="rounded-md bg-primary px-2 py-0.5 text-sm font-bold text-primary-foreground">
                      -{pct}%
                    </span>
                  )}
                </>
              )}
            </div>
            <p className="mt-1 text-xs text-muted">Giá đã bao gồm VAT</p>
          </div>

          {p.specifications.length > 0 && (
            <ul className="mt-5 grid gap-1.5 text-sm sm:grid-cols-2">
              {p.specifications.slice(0, 6).map((s) => (
                <li key={s.specKey} className="flex gap-1.5">
                  <span className="text-primary">•</span>
                  <span className="text-muted">{s.specKey}:</span>
                  <span className="font-medium">
                    {s.value}
                    {s.unit ? ` ${s.unit}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <a
              href="tel:19000000"
              className={`flex h-12 flex-1 flex-col items-center justify-center rounded-lg font-bold transition ${
                soldOut
                  ? "border border-border bg-surface text-foreground hover:bg-surface-muted"
                  : "bg-primary text-primary-foreground hover:bg-primary-hover"
              }`}
            >
              {soldOut ? "Liên hệ khi có hàng" : "Gọi đặt hàng: 1900 0000"}
            </a>
          </div>

          <ul className="mt-6 grid gap-2 border-t border-border pt-5 text-sm text-muted sm:grid-cols-2">
            {["Bảo hành chính hãng", "Giao hàng toàn quốc", "Đổi trả trong 7 ngày", "Hỗ trợ lắp đặt miễn phí"].map((t) => (
              <li key={t} className="flex items-center gap-2">
                <span className="grid h-5 w-5 place-items-center rounded-full bg-success/15 text-[11px] text-success">✓</span>
                {t}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-5">
        <section className="rounded-2xl border border-border bg-surface p-6 lg:col-span-3">
          <h2 className="text-lg font-bold">Mô tả sản phẩm</h2>
          {p.description ? (
            <p className="mt-3 whitespace-pre-line leading-7 text-foreground/90">{p.description}</p>
          ) : (
            <p className="mt-3 text-muted">Chưa có mô tả.</p>
          )}
        </section>
        <section className="rounded-2xl border border-border bg-surface p-6 lg:col-span-2">
          <h2 className="text-lg font-bold">Thông số kỹ thuật</h2>
          {p.specifications.length ? (
            <table className="mt-3 w-full text-sm">
              <tbody>
                {p.specifications.map((s, i) => (
                  <tr key={s.specKey} className={i % 2 ? "" : "bg-surface-muted/60"}>
                    <th className="w-2/5 px-3 py-2 text-left font-medium text-muted">{s.specKey}</th>
                    <td className="px-3 py-2 font-medium">
                      {s.value}
                      {s.unit ? ` ${s.unit}` : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="mt-3 text-muted">Chưa có thông số.</p>
          )}
        </section>
      </div>

      {p.categoryId && <Related categoryId={p.categoryId} excludeId={p.id} />}
    </>
  );
}

function Related({ categoryId, excludeId }: { categoryId: number; excludeId: number }) {
  const { data } = useAsync(`related:${categoryId}`, () => productApi.search({ categoryId, size: 5 }));
  const items = data?.content.filter((x) => x.id !== excludeId).slice(0, 4) ?? [];
  if (!items.length) return null;
  return (
    <section className="mt-10">
      <h2 className="mb-4 text-xl font-bold">Sản phẩm tương tự</h2>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {items.map((x) => (
          <ProductCard key={x.id} product={x} />
        ))}
      </div>
    </section>
  );
}
