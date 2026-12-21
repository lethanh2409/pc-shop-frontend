"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { qs } from "@/lib/catalog";
import { formatDateTime, inventoryApi, STOCK_TX_TYPE } from "@/lib/shop";
import type { StockTransaction, StockTxType } from "@/lib/shop";
import { useAsync } from "@/lib/use-async";
import { Alert, EmptyState, Pagination } from "@/components/ui";
import { PageHeader } from "../admin-shell";
import { Table, Td, Th } from "../table";

const TYPES: ("" | StockTxType)[] = ["", "IMPORT", "EXPORT", "ADJUST", "RETURN"];

export function StockTypeBadge({ type }: { type: StockTxType }) {
  const meta = STOCK_TX_TYPE[type] ?? { label: type, className: "bg-muted/15 text-muted" };
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${meta.className}`}>{meta.label}</span>;
}

export function StockChange({ value }: { value: number }) {
  return (
    <span className={`font-bold tabular-nums ${value > 0 ? "text-success" : value < 0 ? "text-danger" : "text-muted"}`}>
      {value > 0 ? `+${value}` : value}
    </span>
  );
}

export function TxReference({ tx }: { tx: StockTransaction }) {
  if (tx.referenceType === "ORDER" && tx.referenceId) {
    return (
      <Link href={`/admin/orders/${tx.referenceId}`} className="font-semibold text-primary hover:underline">
        Đơn #{tx.referenceId}
      </Link>
    );
  }
  if (tx.referenceType?.startsWith("RETURN") && tx.referenceId) {
    return (
      <Link href={`/admin/returns/${tx.referenceId}`} className="font-semibold text-primary hover:underline">
        Đổi trả #{tx.referenceId}
      </Link>
    );
  }
  return tx.referenceType ? <span>{`${tx.referenceType} ${tx.referenceId ?? ""}`}</span> : null;
}

/** Filters live in the URL so a product page can deep-link here (?productId=…). */
export function StockHistory() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const q = {
    productId: params.get("productId") ?? "",
    type: params.get("type") ?? "",
    from: params.get("from") ?? "",
    to: params.get("to") ?? "",
    page: Math.max(0, Number(params.get("page") ?? 0) || 0),
  };
  const update = (patch: Partial<typeof q>) => {
    const next = { ...q, page: 0, ...patch };
    router.replace(`${pathname}${qs({ ...next, page: next.page || "" })}`, { scroll: false });
  };

  const invalidRange = !!(q.from && q.to && q.from > q.to);
  const { data, error, loading } = useAsync(invalidRange ? null : `stock:${params.toString()}`, () =>
    inventoryApi.history({
      productId: q.productId || undefined,
      type: q.type || undefined,
      from: q.from || undefined,
      to: q.to || undefined,
      page: q.page,
    }),
  );

  const productName = q.productId ? data?.content[0]?.productName : undefined;
  const select = "h-10 rounded-lg border border-border bg-surface px-2 text-sm";

  return (
    <>
      <PageHeader title="Lịch sử kho" subtitle="Nhập, xuất và kiểm kê — mới nhất trước. Hàng đang giữ cho đơn không nằm ở đây." />

      <div className="mb-3 flex gap-1 overflow-x-auto rounded-xl border border-border bg-surface p-1">
        {TYPES.map((t) => (
          <button
            key={t || "all"}
            onClick={() => update({ type: t })}
            className={`shrink-0 rounded-lg px-4 py-2 text-sm font-medium transition ${
              q.type === t ? "bg-primary text-primary-foreground" : "text-muted hover:bg-surface-muted hover:text-foreground"
            }`}
          >
            {t ? STOCK_TX_TYPE[t].label : "Tất cả"}
          </button>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-border bg-surface p-3 text-sm">
        <span className="text-muted">Ngày</span>
        <input type="date" value={q.from} max={q.to || undefined} onChange={(e) => update({ from: e.target.value })} aria-label="Từ ngày" className={select} />
        <span className="text-muted">→</span>
        <input type="date" value={q.to} min={q.from || undefined} onChange={(e) => update({ to: e.target.value })} aria-label="Đến ngày" className={select} />
        {q.productId && (
          <span className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary">
            Sản phẩm: {productName ?? `#${q.productId}`}
            <button type="button" onClick={() => update({ productId: "" })} aria-label="Bỏ lọc sản phẩm" className="text-base leading-none">
              ×
            </button>
          </span>
        )}
        {(q.type || q.from || q.to || q.productId) && (
          <button type="button" onClick={() => router.replace(pathname, { scroll: false })} className="ml-auto font-semibold text-primary hover:underline">
            Xoá bộ lọc
          </button>
        )}
      </div>

      {invalidRange && <Alert>Ngày bắt đầu phải trước ngày kết thúc.</Alert>}
      {error && <Alert>{error}</Alert>}
      {data && data.content.length === 0 ? (
        <EmptyState>Không có giao dịch kho nào.</EmptyState>
      ) : (
        <Table loading={loading && !data}>
          <thead>
            <tr>
              <Th>Thời gian</Th>
              <Th>Sản phẩm</Th>
              <Th>Loại</Th>
              <Th className="text-right">Thay đổi</Th>
              <Th>Ghi chú / tham chiếu</Th>
              <Th>Người thực hiện</Th>
            </tr>
          </thead>
          <tbody className={loading ? "opacity-60" : ""}>
            {data?.content.map((tx) => (
              <tr key={tx.id}>
                <Td className="whitespace-nowrap text-xs text-muted">{formatDateTime(tx.createdAt)}</Td>
                <Td>
                  <Link href={`/admin/products/${tx.productId}`} className="line-clamp-1 font-medium hover:text-primary">
                    {tx.productName}
                  </Link>
                  <button
                    type="button"
                    onClick={() => update({ productId: String(tx.productId) })}
                    className="text-xs text-muted hover:text-primary"
                    title="Chỉ xem sản phẩm này"
                  >
                    {tx.sku ?? `#${tx.productId}`} · lọc
                  </button>
                </Td>
                <Td>
                  <StockTypeBadge type={tx.type} />
                </Td>
                <Td className="text-right">
                  <StockChange value={tx.stockChange} />
                </Td>
                <Td className="text-sm">
                  {tx.note && <p className="max-w-72 truncate" title={tx.note}>{tx.note}</p>}
                  <TxReference tx={tx} />
                  {!tx.note && !tx.referenceType && <span className="text-muted">—</span>}
                </Td>
                <Td className="text-sm">{tx.createdBy ? `@${tx.createdBy}` : <span className="text-muted">Hệ thống</span>}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <div className="mt-5">
        <Pagination page={q.page} totalPages={data?.totalPages ?? 0} onChange={(p) => update({ page: p })} />
      </div>
    </>
  );
}
