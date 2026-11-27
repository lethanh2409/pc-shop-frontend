"use client";

import Link from "next/link";
import { brandApi, categoryApi, productApi } from "@/lib/catalog";
import { orderApi } from "@/lib/shop";
import { useAsync } from "@/lib/use-async";
import { PageHeader } from "./admin-shell";

export function Dashboard() {
  const newOrders = useAsync("new-orders", () => orderApi.searchAdmin("NEW", 0, 1));
  const shipping = useAsync("ship-orders", () => orderApi.searchAdmin("CONFIRMED", 0, 1));
  const products = useAsync("products", () => productApi.searchAdmin({ size: 1 }));
  const active = useAsync("active", () => productApi.searchAdmin({ size: 1, status: "ACTIVE" }));
  const outOfStock = useAsync("oos", () => productApi.searchAdmin({ size: 1, status: "OUT_OF_STOCK" }));
  const categories = useAsync("categories", () => categoryApi.listAdmin(0, 1));
  const brands = useAsync("brands", () => brandApi.listAdmin(0, 1));

  const cards = [
    { label: "Đơn chờ xác nhận", value: newOrders.data?.totalElements, href: "/admin/orders" },
    { label: "Đơn chờ giao", value: shipping.data?.totalElements, href: "/admin/orders" },
    { label: "Sản phẩm", value: products.data?.totalElements, href: "/admin/products" },
    { label: "Đang bán", value: active.data?.totalElements, href: "/admin/products" },
    { label: "Hết hàng", value: outOfStock.data?.totalElements, href: "/admin/products" },
    { label: "Danh mục", value: categories.data?.totalElements, href: "/admin/categories" },
    { label: "Thương hiệu", value: brands.data?.totalElements, href: "/admin/brands" },
  ];

  return (
    <>
      <PageHeader title="Tổng quan" subtitle="Tình hình danh mục sản phẩm của cửa hàng" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => (
          <Link
            key={c.label}
            href={c.href}
            className="rounded-xl border border-border bg-surface p-5 transition hover:border-primary/40 hover:shadow-md"
          >
            <p className="text-sm text-muted">{c.label}</p>
            <p className="mt-1 text-3xl font-bold tabular-nums">
              {c.value ?? <span className="inline-block h-8 w-12 animate-pulse rounded bg-surface-muted align-middle" />}
            </p>
          </Link>
        ))}
      </div>

      <div className="mt-8 rounded-xl border border-border bg-surface p-6">
        <h2 className="font-semibold">Thứ tự tạo dữ liệu</h2>
        <ol className="mt-3 grid gap-3 text-sm sm:grid-cols-2 xl:grid-cols-5">
          {[
            ["1. Danh mục", "Tạo danh mục (CPU, VGA, RAM…)", "/admin/categories"],
            ["2. Thông số", "Khai báo mẫu thông số cho từng danh mục", "/admin/categories"],
            ["3. Thương hiệu", "Thêm các hãng sản xuất", "/admin/brands"],
            ["4. Sản phẩm", "Tạo sản phẩm, điền giá và thông số", "/admin/products/new"],
            ["5. Luật tương thích", "Khai báo luật cho PC Builder", "/admin/compatibility-rules"],
          ].map(([t, d, href]) => (
            <li key={t}>
              <Link href={href} className="block rounded-lg bg-surface-muted p-4 transition hover:bg-primary/10">
                <p className="font-semibold">{t}</p>
                <p className="mt-1 text-muted">{d}</p>
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </>
  );
}
