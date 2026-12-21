"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import { api } from "@/lib/api";
import { categoryApi, formatPrice, formatSpecFilters, parseSpecFilters, productApi, qs, specValueLabel } from "@/lib/catalog";
import type { SpecFilters } from "@/lib/catalog";
import type { Brand, Category, Page } from "@/lib/types";
import { useAsync } from "@/lib/use-async";
import { ProductCard, ProductGridSkeleton } from "@/components/product-card";
import { CategoryBestSellers } from "@/components/recommendations";
import { Alert, EmptyState, Pagination } from "@/components/ui";
import { FilterGroup, RangeForm, SpecFilter } from "./spec-filter";

const SORTS = [
  { value: "createdAt,desc", label: "Mới nhất" },
  { value: "price,asc", label: "Giá tăng dần" },
  { value: "price,desc", label: "Giá giảm dần" },
  { value: "productName,asc", label: "Tên A → Z" },
];

const PRICE_RANGES = [
  { label: "Dưới 2 triệu", min: "", max: "2000000" },
  { label: "2 – 5 triệu", min: "2000000", max: "5000000" },
  { label: "5 – 10 triệu", min: "5000000", max: "10000000" },
  { label: "10 – 20 triệu", min: "10000000", max: "20000000" },
  { label: "Trên 20 triệu", min: "20000000", max: "" },
];

const PAGE_SIZE = 20;

export function ProductBrowser() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const q = {
    keyword: params.get("keyword") ?? "",
    categoryId: params.get("categoryId") ?? "",
    brandId: params.get("brandId") ?? "",
    minPrice: params.get("minPrice") ?? "",
    maxPrice: params.get("maxPrice") ?? "",
    sort: params.get("sort") ?? SORTS[0].value,
    page: Math.max(0, Number(params.get("page") ?? 0) || 0),
  };
  // Spec keys belong to a category: without one the filters mean nothing (the API answers 400).
  const specs: SpecFilters = q.categoryId ? parseSpecFilters(params.getAll("spec")) : {};
  const spec = formatSpecFilters(specs);

  const update = (patch: Partial<Record<keyof typeof q, string | number>> & { spec?: string[] }) => {
    const next = { ...q, page: 0, spec: "categoryId" in patch ? [] : spec, ...patch };
    if (next.sort === SORTS[0].value) next.sort = "";
    router.push(`${pathname}${qs(next.page ? next : { ...next, page: "" })}`, { scroll: false });
  };

  const products = useAsync(`p:${params.toString()}`, () => productApi.search({ ...q, spec, size: PAGE_SIZE }));
  const categories = useAsync("cats", () => categoryApi.listActive());
  const brands = useAsync("brands", () => api<Page<Brand>>("/brands?page=0&size=100&sort=brandName,asc"));

  const facetQuery = { keyword: q.keyword, categoryId: q.categoryId, brandId: q.brandId, minPrice: q.minPrice, maxPrice: q.maxPrice, spec };
  const facetRes = useAsync(q.categoryId ? `facets:${qs(facetQuery)}` : null, async () => ({
    categoryId: q.categoryId,
    facets: await productApi.facets(facetQuery),
  }));
  // While another category loads, its predecessor's facets are still in `data`.
  const facets = q.categoryId && facetRes.data?.categoryId === q.categoryId ? facetRes.data.facets : null;

  // Keys match without regard to case, so reuse the spelling already in the URL.
  const urlKey = (key: string) => Object.keys(specs).find((k) => k.toLowerCase() === key.toLowerCase()) ?? key;
  const setSpec = (key: string, values: string[]) => update({ spec: formatSpecFilters({ ...specs, [urlKey(key)]: values }) });

  const catName = categories.data?.find((c) => String(c.id) === q.categoryId)?.categoryName;
  const brandName = brands.data?.content.find((b) => String(b.id) === q.brandId)?.brandName;
  const title = q.keyword ? `Kết quả cho “${q.keyword}”` : (catName ?? brandName ?? "Tất cả sản phẩm");
  const hasFilters = !!(q.keyword || q.categoryId || q.brandId || q.minPrice || q.maxPrice || spec.length);
  const activeFilterCount = [q.categoryId, q.brandId, q.minPrice || q.maxPrice].filter(Boolean).length + Object.keys(specs).length;
  // Mobile: filters collapse behind a button so products come first and the
  // category/brand lists loading in do not push the grid down (layout shift).
  const [filtersOpen, setFiltersOpen] = useState(false);

  const allBrands = (brands.data?.content ?? []).map((b): { id: number; name: string; count?: number } => ({ id: b.id, name: b.brandName }));
  // In a category: only its brands, plus the selected one so it can be unselected.
  const brandOptions = facets
    ? [...facets.brands, ...allBrands.filter((b) => String(b.id) === q.brandId && !facets.brands.some((f) => f.id === b.id))]
    : allBrands;

  return (
    <div className="flex flex-col gap-6 lg:flex-row">
      <aside className="space-y-5 lg:w-64 lg:shrink-0">
        <SearchBox key={q.keyword} initial={q.keyword} onSearch={(keyword) => update({ keyword })} />
        <button
          type="button"
          onClick={() => setFiltersOpen((o) => !o)}
          aria-expanded={filtersOpen}
          aria-controls="product-filters"
          className="flex w-full items-center justify-between rounded-lg border border-border bg-surface px-4 py-2.5 text-sm font-semibold lg:hidden"
        >
          <span>Bộ lọc{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}</span>
          <span aria-hidden>{filtersOpen ? "▲" : "▼"}</span>
        </button>
        <div id="product-filters" className={`space-y-5 lg:block ${filtersOpen ? "" : "hidden"}`}>
          <FilterGroup title="Danh mục">
            <CategoryTree
              categories={categories.data ?? []}
              selected={q.categoryId}
              onSelect={(categoryId) => update({ categoryId })}
            />
          </FilterGroup>
          <FilterGroup title="Thương hiệu">
            <div className="flex flex-wrap gap-1.5">
              {brandOptions.map((b) => (
                <Chip
                  key={b.id}
                  active={q.brandId === String(b.id)}
                  onClick={() => update({ brandId: q.brandId === String(b.id) ? "" : b.id })}
                >
                  {b.name}
                  {b.count !== undefined && <span className="opacity-70"> ({b.count})</span>}
                </Chip>
              ))}
            </div>
          </FilterGroup>
          <FilterGroup title="Khoảng giá">
            <div className="flex flex-col gap-1">
              {PRICE_RANGES.map((r) => {
                const active = q.minPrice === r.min && q.maxPrice === r.max;
                return (
                  <label key={r.label} className="flex cursor-pointer items-center gap-2 rounded-md px-1 py-1 text-sm hover:text-primary">
                    <input
                      type="radio"
                      name="price"
                      className="accent-primary"
                      checked={active}
                      onChange={() => update({ minPrice: r.min, maxPrice: r.max })}
                    />
                    {r.label}
                  </label>
                );
              })}
            </div>
            <div className="mt-2">
              <RangeForm
                key={`${q.minPrice}-${q.maxPrice}`}
                label="Giá"
                min={q.minPrice}
                max={q.maxPrice}
                minHint="Từ (đ)"
                maxHint="Đến (đ)"
                money
                onApply={(minPrice, maxPrice) => update({ minPrice, maxPrice })}
              />
            </div>
            {facets?.price && (
              <p className="mt-2 text-xs text-muted">
                Hiện có từ {formatPrice(facets.price.min)} đến {formatPrice(facets.price.max)}
              </p>
            )}
          </FilterGroup>
          {facets?.specs.map((s) => (
            <SpecFilter key={s.specTemplateId} spec={s} selected={specs[urlKey(s.specKey)] ?? []} onChange={(v) => setSpec(s.specKey, v)} />
          ))}
          {hasFilters && (
            <button
              onClick={() => router.push(pathname)}
              className="w-full rounded-lg border border-border bg-surface py-2 text-sm font-semibold hover:bg-surface-muted"
            >
              Xoá bộ lọc
            </button>
          )}
        </div>
      </aside>

      <section className="min-w-0 flex-1">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
            {products.data && <p className="text-sm text-muted">{products.data.totalElements} sản phẩm</p>}
          </div>
          <select
            value={q.sort}
            onChange={(e) => update({ sort: e.target.value })}
            className="h-10 rounded-lg border border-border bg-surface px-3 text-sm outline-none focus:border-primary"
            aria-label="Sắp xếp"
          >
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        {spec.length > 0 && (
          <ul className="mb-4 flex flex-wrap gap-2" aria-label="Bộ lọc đang chọn">
            {Object.entries(specs).flatMap(([key, values]) =>
              values.map((v) => (
                <li key={`${key}:${v}`}>
                  <button
                    onClick={() => setSpec(key, values.filter((x) => x !== v))}
                    aria-label={`Bỏ lọc ${key} ${specValueLabel(v)}`}
                    className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary hover:bg-primary/20"
                  >
                    {key}: {specValueLabel(v)} ✕
                  </button>
                </li>
              )),
            )}
          </ul>
        )}

        {q.categoryId && !q.keyword && !spec.length && q.page === 0 && (
          <CategoryBestSellers key={q.categoryId} categoryId={q.categoryId} categoryName={catName} />
        )}

        {products.error ? (
          <Alert>{products.error}</Alert>
        ) : !products.data ? (
          <ProductGridSkeleton />
        ) : products.data.content.length === 0 ? (
          <EmptyState>Không tìm thấy sản phẩm phù hợp. Thử bỏ bớt bộ lọc nhé.</EmptyState>
        ) : (
          <div
            className={`grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4 ${products.loading ? "opacity-60" : ""}`}
          >
            {products.data.content.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
        <div className="mt-8">
          <Pagination
            page={q.page}
            totalPages={products.data?.totalPages ?? 0}
            onChange={(page) => {
              update({ page });
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        </div>
      </section>
    </div>
  );
}

function SearchBox({ initial, onSearch }: { initial: string; onSearch: (k: string) => void }) {
  const [value, setValue] = useState(initial);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSearch(value.trim());
  };
  return (
    <form onSubmit={submit} className="relative">
      <input
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Tìm theo tên hoặc mã…"
        className="h-11 w-full rounded-lg border border-border bg-surface pl-3.5 pr-10 text-sm outline-none focus:border-primary focus:ring-4 focus:ring-primary/15"
        aria-label="Tìm sản phẩm"
      />
      <button type="submit" aria-label="Tìm" className="absolute right-1 top-1 grid h-9 w-9 place-items-center rounded-md text-muted hover:text-primary">
        <SearchIcon />
      </button>
    </form>
  );
}

function CategoryTree({
  categories,
  selected,
  onSelect,
}: {
  categories: Category[];
  selected: string;
  onSelect: (id: string | number) => void;
}) {
  const children = useMemo(() => {
    const m = new Map<number | null, Category[]>();
    for (const c of categories) {
      const k = c.parentId ?? null;
      m.set(k, [...(m.get(k) ?? []), c]);
    }
    return m;
  }, [categories]);

  const render = (parent: number | null, depth: number) =>
    (children.get(parent) ?? []).map((c) => (
      <li key={c.id}>
        <button
          onClick={() => onSelect(selected === String(c.id) ? "" : c.id)}
          style={{ paddingLeft: `${depth * 14 + 8}px` }}
          className={`w-full rounded-md py-1.5 pr-2 text-left text-sm transition ${
            selected === String(c.id) ? "bg-primary/10 font-semibold text-primary" : "hover:text-primary"
          }`}
        >
          {c.categoryName}
        </button>
        {children.has(c.id) && <ul>{render(c.id, depth + 1)}</ul>}
      </li>
    ));

  if (!categories.length) return <p className="text-sm text-muted">Chưa có danh mục.</p>;
  return (
    <ul>
      <li>
        <button
          onClick={() => onSelect("")}
          className={`w-full rounded-md px-2 py-1.5 text-left text-sm ${!selected ? "bg-primary/10 font-semibold text-primary" : "hover:text-primary"}`}
        >
          Tất cả
        </button>
      </li>
      {render(null, 0)}
    </ul>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
        active ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-primary hover:text-primary"
      }`}
    >
      {children}
    </button>
  );
}

export function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}
