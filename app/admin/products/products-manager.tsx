"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { categoryApi, formatPrice, productApi } from "@/lib/catalog";
import type { Product } from "@/lib/catalog";
import type { Brand, Page } from "@/lib/types";
import { useAsync } from "@/lib/use-async";
import { Modal } from "@/components/modal";
import { Alert, EmptyState, Pagination, RemoteImage, StatusBadge } from "@/components/ui";
import { InventoryPanel } from "./inventory-panel";
import { PageHeader } from "../admin-shell";
import { RowActions, Table, Td, Th, useNotice } from "../table";

export function ProductsManager() {
  const [keywordInput, setKeywordInput] = useState("");
  const [filters, setFilters] = useState({ keyword: "", status: "", categoryId: "", brandId: "" });
  const [page, setPage] = useState(0);
  const [stockFor, setStockFor] = useState<Product | null>(null);
  const notice = useNotice();

  // Debounce typing into the search box.
  useEffect(() => {
    const t = setTimeout(() => {
      setFilters((f) => (f.keyword === keywordInput.trim() ? f : { ...f, keyword: keywordInput.trim() }));
      setPage(0);
    }, 350);
    return () => clearTimeout(t);
  }, [keywordInput]);

  const query = { ...filters, page, size: 20, sort: "id,desc" };
  const list = useAsync(`products:${JSON.stringify(query)}`, () => productApi.searchAdmin(query));
  const categories = useAsync("cats", () => categoryApi.listAdmin(0, 100));
  const brands = useAsync("brands", () => api<Page<Brand>>("/admin/brands?page=0&size=100&sort=brandName,asc", { auth: true }));

  const setFilter = (k: keyof typeof filters) => (e: { target: { value: string } }) => {
    setFilters((f) => ({ ...f, [k]: e.target.value }));
    setPage(0);
  };

  async function toggle(p: Product) {
    const activate = p.status === "INACTIVE";
    if (!activate && !confirm(`Ẩn sản phẩm "${p.productName}" khỏi cửa hàng?`)) return;
    try {
      await productApi.setActive(p.id, activate);
      notice.show("success", activate ? "Đã mở bán sản phẩm." : "Đã ẩn sản phẩm.");
      list.reload();
    } catch (err) {
      notice.show("error", (err as Error).message);
    }
  }

  const select = "h-10 rounded-lg border border-border bg-surface px-3 text-sm outline-none focus:border-primary";
  const data = list.data;

  return (
    <>
      <PageHeader
        title="Sản phẩm"
        subtitle={data ? `${data.totalElements} sản phẩm` : undefined}
        action={
          <Link
            href="/admin/products/new"
            className="inline-flex h-11 items-center rounded-lg bg-primary px-5 font-semibold text-primary-foreground transition hover:bg-primary-hover"
          >
            + Thêm sản phẩm
          </Link>
        }
      />
      {notice.node}

      <div className="mb-4 flex flex-wrap gap-2">
        <input
          type="search"
          value={keywordInput}
          onChange={(e) => setKeywordInput(e.target.value)}
          placeholder="Tìm theo tên hoặc SKU…"
          className={`${select} min-w-56 flex-1`}
          aria-label="Tìm sản phẩm"
        />
        <select className={select} value={filters.status} onChange={setFilter("status")} aria-label="Trạng thái">
          <option value="">Mọi trạng thái</option>
          <option value="ACTIVE">Đang bán</option>
          <option value="OUT_OF_STOCK">Hết hàng</option>
          <option value="INACTIVE">Đã ẩn</option>
        </select>
        <select className={select} value={filters.categoryId} onChange={setFilter("categoryId")} aria-label="Danh mục">
          <option value="">Mọi danh mục</option>
          {categories.data?.content.map((c) => (
            <option key={c.id} value={c.id}>
              {c.categoryName}
            </option>
          ))}
        </select>
        <select className={select} value={filters.brandId} onChange={setFilter("brandId")} aria-label="Thương hiệu">
          <option value="">Mọi thương hiệu</option>
          {brands.data?.content.map((b) => (
            <option key={b.id} value={b.id}>
              {b.brandName}
            </option>
          ))}
        </select>
      </div>

      {list.error && <Alert>{list.error}</Alert>}

      {data && data.content.length === 0 ? (
        <EmptyState>Không có sản phẩm nào khớp bộ lọc.</EmptyState>
      ) : (
        <Table loading={list.loading && !data}>
          <thead>
            <tr>
              <Th className="w-16">Ảnh</Th>
              <Th>Sản phẩm</Th>
              <Th>Danh mục / Hãng</Th>
              <Th className="text-right">Giá bán</Th>
              <Th>Trạng thái</Th>
              <Th className="text-right">Thao tác</Th>
            </tr>
          </thead>
          <tbody className={list.loading ? "opacity-60" : ""}>
            {data?.content.map((p) => (
              <tr key={p.id}>
                <Td>
                  <RemoteImage src={p.thumbnail} alt={p.productName} className="h-12 w-12 rounded border border-border bg-white" />
                </Td>
                <Td>
                  <p className="line-clamp-2 font-semibold">{p.productName}</p>
                  <p className="text-xs text-muted">SKU: {p.sku}</p>
                </Td>
                <Td className="text-muted">
                  <p>{p.categoryName ?? (p.categoryId ? `#${p.categoryId}` : "—")}</p>
                  <p className="text-xs">{p.brandName ?? ""}</p>
                </Td>
                <Td className="whitespace-nowrap text-right">
                  <p className="font-semibold tabular-nums">{formatPrice(p.finalPrice)}</p>
                  {p.discountPrice !== null && (
                    <p className="text-xs text-muted line-through tabular-nums">{formatPrice(p.price)}</p>
                  )}
                </Td>
                <Td>
                  <StatusBadge status={p.status} />
                </Td>
                <Td>
                  <RowActions
                    editHref={`/admin/products/${p.id}`}
                    active={p.status !== "INACTIVE"}
                    onToggle={() => toggle(p)}
                    extra={
                      <>
                        {p.status !== "INACTIVE" && p.slug && (
                          <Link
                            href={`/products/${p.slug}`}
                            target="_blank"
                            className="rounded-md px-2.5 py-1.5 text-xs font-semibold text-primary transition hover:bg-primary/10"
                          >
                            Xem
                          </Link>
                        )}
                        <button
                          onClick={() => setStockFor(p)}
                          className="rounded-md px-2.5 py-1.5 text-xs font-semibold text-primary transition hover:bg-primary/10"
                        >
                          Kho
                        </button>
                      </>
                    }
                  />
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <div className="mt-5">
        <Pagination page={page} totalPages={data?.totalPages ?? 0} onChange={setPage} />
      </div>

      <Modal open={stockFor !== null} title={`Tồn kho · ${stockFor?.productName ?? ""}`} onClose={() => setStockFor(null)}>
        {stockFor && <InventoryPanel productId={stockFor.id} onChanged={list.reload} />}
      </Modal>
    </>
  );
}
