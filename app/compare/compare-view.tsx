"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { COMPARE_MAX, COMPARE_MIN, formatPrice, productApi } from "@/lib/catalog";
import { compareStore } from "@/lib/compare";
import { useAsync } from "@/lib/use-async";
import { Alert, EmptyState, RemoteImage, Spinner } from "@/components/ui";

/** The ids live in the URL, so a comparison can be shared. */
export function CompareView() {
  const router = useRouter();
  const raw = useSearchParams().get("ids") ?? "";
  const ids = [...new Set(raw.split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, COMPARE_MAX);
  const enough = ids.length >= COMPARE_MIN;
  const { data, error, loading } = useAsync(enough ? `compare:${ids.join(",")}` : null, () => productApi.compare(ids));
  const [onlyDiff, setOnlyDiff] = useState(false);

  function remove(id: number) {
    compareStore.remove(id);
    router.replace(`/compare?ids=${ids.filter((i) => i !== id).join(",")}`, { scroll: false });
  }

  const browse = (
    <Link href="/products" className="font-semibold text-primary hover:underline">
      Chọn thêm sản phẩm
    </Link>
  );

  if (!enough) {
    return (
      <EmptyState>
        Cần ít nhất {COMPARE_MIN} sản phẩm cùng loại để so sánh. {browse}
      </EmptyState>
    );
  }
  if (error) {
    return (
      <div className="space-y-4">
        <Alert>{error}</Alert>
        <button
          onClick={() => {
            compareStore.clear();
            router.push("/products");
          }}
          className="text-sm font-semibold text-primary hover:underline"
        >
          Xoá danh sách và chọn lại
        </button>
      </div>
    );
  }
  if (!data) return <Spinner className="h-6 w-6 text-muted" />;

  const rows = onlyDiff ? data.specs.filter((s) => s.different) : data.specs;
  const label =
    "sticky left-0 z-10 w-28 min-w-28 border-r border-border bg-surface px-3 py-3 text-left align-top font-medium text-muted sm:w-44 sm:min-w-44";
  const cell = "min-w-44 px-4 py-3 align-top";

  return (
    <>
      <label className="mb-3 inline-flex cursor-pointer items-center gap-2 text-sm">
        <input type="checkbox" className="accent-primary" checked={onlyDiff} onChange={(e) => setOnlyDiff(e.target.checked)} />
        Chỉ hiện thông số khác nhau
      </label>
      <div className={`overflow-x-auto rounded-2xl border border-border bg-surface ${loading ? "opacity-60" : ""}`}>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border">
              <th className={label}>Sản phẩm</th>
              {data.products.map((p) => (
                <th key={p.id} className={`${cell} text-left font-normal`}>
                  <Link href={`/products/${p.slug}`} className="group block">
                    <RemoteImage src={p.thumbnail} alt={p.productName} className="h-32 w-32 rounded-lg bg-white" />
                    <span className="mt-2 line-clamp-3 font-semibold group-hover:text-primary">{p.productName}</span>
                  </Link>
                  <p className="mt-1 text-lg font-bold text-primary tabular-nums">{formatPrice(p.finalPrice)}</p>
                  {p.discountPrice !== null && <p className="text-xs text-muted line-through tabular-nums">{formatPrice(p.price)}</p>}
                  <button onClick={() => remove(p.id)} className="mt-2 text-xs font-semibold text-muted hover:text-danger">
                    Bỏ khỏi so sánh
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-border">
              <th className={label}>Thương hiệu</th>
              {data.products.map((p) => (
                <td key={p.id} className={cell}>
                  {p.brandName ?? "—"}
                </td>
              ))}
            </tr>
            <tr className="border-b border-border">
              <th className={label}>Tình trạng</th>
              {data.products.map((p) => (
                <td key={p.id} className={cell}>
                  {p.status === "OUT_OF_STOCK" ? "Tạm hết hàng" : "Còn hàng"}
                </td>
              ))}
            </tr>
            {rows.map((s) => (
              <tr key={s.specTemplateId} className="border-b border-border last:border-0">
                <th className={label}>{s.specKey}</th>
                {data.products.map((p, i) => {
                  const v = s.values[i];
                  return (
                    <td key={p.id} className={`${cell} ${s.different ? "bg-primary/5 font-semibold" : ""}`}>
                      {v ? `${v}${s.unit ? ` ${s.unit}` : ""}` : <span className="font-normal text-muted">—</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm text-muted">
        {rows.length === 0 ? "Không có thông số nào để hiển thị. " : "Dòng tô màu là thông số khác nhau. "}
        {ids.length < COMPARE_MAX && browse}
      </p>
    </>
  );
}
