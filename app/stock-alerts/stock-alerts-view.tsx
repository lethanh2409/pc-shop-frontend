"use client";

import { useState } from "react";
import { stockAlertApi } from "@/lib/stock-alert";
import { useAsync } from "@/lib/use-async";
import { ProductCard, ProductGridSkeleton } from "@/components/product-card";
import { Alert, EmptyState, Pagination } from "@/components/ui";

export function StockAlertsView() {
  const [page, setPage] = useState(0);
  const { data, error, reload } = useAsync(`stock-alerts:${page}`, () => stockAlertApi.list(page));
  const [busy, setBusy] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function remove(id: number) {
    setBusy(id);
    setActionError(null);
    try {
      await stockAlertApi.unsubscribe(id);
      if (data?.content.length === 1 && page > 0) setPage(page - 1);
      else reload();
    } catch (err) {
      setActionError((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <h1 className="mb-1 text-2xl font-bold tracking-tight">Chờ hàng về</h1>
      <p className="mb-5 text-sm text-muted">Bạn sẽ nhận một email khi sản phẩm có hàng trở lại, sau đó sản phẩm tự rời danh sách này.</p>
      {(error || actionError) && (
        <div className="mb-4">
          <Alert>{error ?? actionError}</Alert>
        </div>
      )}
      {!data ? (
        !error && <ProductGridSkeleton count={4} />
      ) : data.content.length === 0 ? (
        <EmptyState>Bạn chưa đăng ký sản phẩm nào. Bấm “Báo khi có hàng” ở trang của sản phẩm đang hết hàng.</EmptyState>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {data.content.map((p) => (
            <div key={p.id} className="flex flex-col gap-2">
              <div className="flex-1">
                <ProductCard product={p} />
              </div>
              <button
                onClick={() => remove(p.id)}
                disabled={busy !== null}
                className="rounded-lg border border-border bg-surface py-2 text-sm font-semibold hover:bg-surface-muted disabled:opacity-60"
              >
                Huỷ đăng ký
              </button>
            </div>
          ))}
        </div>
      )}
      <div className="mt-6">
        <Pagination page={page} totalPages={data?.totalPages ?? 0} onChange={setPage} />
      </div>
    </>
  );
}
