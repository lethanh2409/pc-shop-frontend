"use client";

import Link from "next/link";
import { useState } from "react";
import { formatPrice } from "@/lib/catalog";
import { formatSpecValue, visibleRows } from "@/lib/compare";
import type { Comparison } from "@/lib/compare";
import { RemoteImage } from "@/components/ui";

/** Products as columns, specs as rows; rows where the products differ are highlighted. */
export function CompareTable({ comparison, onRemove }: { comparison: Comparison; onRemove?: (id: number) => void }) {
  const [onlyDifferences, setOnlyDifferences] = useState(false);
  const { products, specs } = comparison;
  const rows = visibleRows(specs, onlyDifferences);
  const cheapest = Math.min(...products.map((p) => p.finalPrice));

  return (
    <div>
      <label className="mb-4 inline-flex cursor-pointer items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={onlyDifferences}
          onChange={(e) => setOnlyDifferences(e.target.checked)}
          className="h-4 w-4 accent-primary"
        />
        Chỉ hiện điểm khác nhau
      </label>

      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full min-w-[640px] table-fixed border-collapse text-sm">
          <thead>
            <tr>
              <th scope="col" className="w-40 bg-surface-muted p-3 text-left align-bottom font-semibold">
                Sản phẩm
              </th>
              {products.map((p) => (
                <th key={p.id} scope="col" className="relative border-l border-border p-3 text-left align-top font-normal">
                  {onRemove && (
                    <button
                      type="button"
                      onClick={() => onRemove(p.id)}
                      aria-label={`Bỏ ${p.productName} khỏi so sánh`}
                      className="absolute right-2 top-2 grid h-6 w-6 place-items-center rounded-full text-muted hover:bg-surface-muted hover:text-foreground"
                    >
                      ×
                    </button>
                  )}
                  <Link href={`/products/${p.slug}`} className="group block">
                    <RemoteImage src={p.thumbnail} alt={p.productName} className="mx-auto aspect-square w-28 bg-white" />
                    <span className="mt-2 line-clamp-2 font-semibold group-hover:text-primary">{p.productName}</span>
                  </Link>
                  <p className="mt-1 text-base font-bold tabular-nums text-primary">
                    {formatPrice(p.finalPrice)}
                    {products.length > 1 && p.finalPrice === cheapest && (
                      <span className="ml-2 rounded bg-success/10 px-1.5 py-0.5 text-xs font-semibold text-success">
                        Rẻ nhất
                      </span>
                    )}
                  </p>
                  {p.status === "OUT_OF_STOCK" && <p className="text-xs font-semibold text-danger">Hết hàng</p>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="border-t border-border">
              <th scope="row" className="bg-surface-muted p-3 text-left font-medium">
                Thương hiệu
              </th>
              {products.map((p) => (
                <td key={p.id} className="border-l border-border p-3">
                  {p.brandName ?? "—"}
                </td>
              ))}
            </tr>
            {rows.map((row) => (
              <tr key={row.specTemplateId} className={`border-t border-border ${row.different ? "bg-primary/5" : ""}`}>
                <th scope="row" className="bg-surface-muted p-3 text-left font-medium">
                  {row.specKey}
                </th>
                {row.values.map((v, i) => (
                  <td key={products[i].id} className={`border-l border-border p-3 ${v === null ? "text-muted" : ""}`}>
                    {formatSpecValue(v, row.unit)}
                  </td>
                ))}
              </tr>
            ))}
            {rows.length === 0 && (
              <tr className="border-t border-border">
                <td colSpan={products.length + 1} className="p-6 text-center text-muted">
                  {onlyDifferences ? "Các sản phẩm có thông số giống nhau." : "Chưa có thông số để so sánh."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
