"use client";

import Link from "next/link";
import { api } from "@/lib/api";
import { categoryApi, productApi } from "@/lib/catalog";
import type { Brand, Page } from "@/lib/types";
import { useAsync } from "@/lib/use-async";
import { ProductCard, ProductGridSkeleton } from "./product-card";
import { EmptyState, RemoteImage } from "./ui";

export function CategoryGrid() {
  const { data, error } = useAsync("home:cats", () => categoryApi.listActive());

  if (error) return <EmptyState>{error}</EmptyState>;
  if (!data) return <SkeletonGrid count={6} />;

  // Top-level categories make up the grid; children show under their parent.
  const roots = data.filter((c) => c.parentId == null);
  const items = roots.length ? roots : data;
  if (!items.length) return <EmptyState>Chưa có danh mục nào.</EmptyState>;

  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
      {items.map((c) => {
        const children = data.filter((x) => x.parentId === c.id);
        return (
          <Link
            key={c.id}
            href={`/products?categoryId=${c.id}`}
            className="group flex flex-col items-center rounded-xl border border-border bg-surface p-4 text-center transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg"
          >
            {c.image ? (
              <RemoteImage src={c.image} alt={c.categoryName} className="h-16 w-16 rounded-full bg-surface-muted p-2" />
            ) : (
              <span className="grid h-16 w-16 place-items-center rounded-full bg-surface-muted text-primary">
                <ChipIcon />
              </span>
            )}
            <p className="mt-3 font-semibold group-hover:text-primary">{c.categoryName}</p>
            {children.length > 0 && (
              <p className="mt-1 line-clamp-2 text-xs text-muted">{children.map((x) => x.categoryName).join(" · ")}</p>
            )}
          </Link>
        );
      })}
    </div>
  );
}

export function BrandGrid() {
  const { data, error } = useAsync("home:brands", () =>
    api<Page<Brand>>("/brands?page=0&size=24&sort=brandName,asc"),
  );

  if (error) return <EmptyState>{error}</EmptyState>;
  if (!data) return <SkeletonGrid count={6} short />;
  if (!data.content.length) return <EmptyState>Chưa có thương hiệu nào.</EmptyState>;

  return (
    <div className="grid grid-cols-3 gap-4 sm:grid-cols-4 lg:grid-cols-6">
      {data.content.map((b) => (
        <Link
          key={b.id}
          href={`/products?brandId=${b.id}`}
          className="flex h-24 flex-col items-center justify-center gap-2 rounded-xl border border-border bg-surface p-3 transition hover:border-primary/40 hover:shadow-md"
          title={b.brandName}
        >
          {b.image && <RemoteImage src={b.image} alt={b.brandName} sizes="160px" className="h-10 w-full" />}
          <span className="text-sm font-semibold">{b.brandName}</span>
        </Link>
      ))}
    </div>
  );
}

export function NewProducts() {
  const { data, error } = useAsync("home:new", () => productApi.search({ size: 8, sort: "createdAt,desc" }));

  if (error) return <EmptyState>{error}</EmptyState>;
  if (!data) return <ProductGridSkeleton count={4} />;
  if (!data.content.length) return <EmptyState>Sản phẩm đang được cập nhật.</EmptyState>;

  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
      {data.content.map((p) => (
        <ProductCard key={p.id} product={p} />
      ))}
    </div>
  );
}

function SkeletonGrid({ count, short }: { count: number; short?: boolean }) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={`animate-pulse rounded-xl bg-surface-muted ${short ? "h-24" : "h-36"}`} />
      ))}
    </div>
  );
}

function ChipIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="6" y="6" width="12" height="12" rx="2" />
      <rect x="9.5" y="9.5" width="5" height="5" rx="1" />
      <path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4" strokeLinecap="round" />
    </svg>
  );
}
