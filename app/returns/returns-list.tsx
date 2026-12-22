"use client";

import Link from "next/link";
import { useState } from "react";
import { formatPrice } from "@/lib/catalog";
import { RETURN_REASON, RETURN_TYPE, returnApi } from "@/lib/returns";
import { formatDateTime } from "@/lib/shop";
import { useAsync } from "@/lib/use-async";
import { ReturnStatusBadge } from "@/components/return-ui";
import { Alert, EmptyState, Pagination } from "@/components/ui";

export function ReturnsList() {
  const [page, setPage] = useState(0);
  const { data, error, loading } = useAsync(`my-returns:${page}`, () => returnApi.mine(page));

  return (
    <>
      <h1 className="mb-5 text-2xl font-bold tracking-tight">Đổi trả & bảo hành</h1>
      {error && <Alert>{error}</Alert>}
      {!data && loading && (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl bg-surface-muted" />
          ))}
        </div>
      )}
      {data && data.content.length === 0 && (
        <EmptyState>
          Bạn chưa có yêu cầu nào. Để tạo yêu cầu, mở một đơn đã hoàn thành trong{" "}
          <Link href="/orders" className="font-semibold text-primary hover:underline">
            Đơn hàng của tôi
          </Link>{" "}
          và bấm “Đổi trả / Bảo hành”.
        </EmptyState>
      )}
      <ul className={`space-y-3 ${loading ? "opacity-60" : ""}`}>
        {data?.content.map((r) => (
          <li key={r.id}>
            <Link
              href={`/returns/${r.id}`}
              className="block rounded-2xl border border-border bg-surface p-5 transition hover:border-primary/40 hover:shadow-md"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">
                  Yêu cầu #{r.id} · {RETURN_TYPE[r.type]?.label ?? r.type}
                </p>
                <ReturnStatusBadge status={r.status} />
              </div>
              <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2 text-sm text-muted">
                <span>
                  Đơn #{r.orderId} · {r.unitCount} sản phẩm · {RETURN_REASON[r.reason] ?? r.reason} · {formatDateTime(r.createdAt)}
                </span>
                {r.type === "REFUND" && r.refundAmount !== null && (
                  <b className="text-base text-primary tabular-nums">{formatPrice(r.refundAmount)}</b>
                )}
              </div>
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-6">
        <Pagination page={page} totalPages={data?.totalPages ?? 0} onChange={setPage} />
      </div>
    </>
  );
}
