"use client";

import Link from "next/link";
import { useState } from "react";
import { refreshAdminCounts, refundApi } from "@/lib/admin-ops";
import type { Refund } from "@/lib/admin-ops";
import { formatPrice } from "@/lib/catalog";
import { formatDateTime, GATEWAY_NAME, isOnlineMethod } from "@/lib/shop";
import { useAsync } from "@/lib/use-async";
import { Alert, EmptyState, Pagination } from "@/components/ui";
import { PageHeader } from "../admin-shell";
import { Table, Td, Th, useNotice } from "../table";

const gateway = (m: string) => (isOnlineMethod(m) ? GATEWAY_NAME[m] : m);

export function RefundsManager() {
  const [pendingOnly, setPendingOnly] = useState(true);
  const [page, setPage] = useState(0);
  const { data, error, loading, reload } = useAsync(`refunds:${pendingOnly}:${page}`, () => refundApi.search(pendingOnly, page));
  const [busy, setBusy] = useState<number | null>(null);
  const notice = useNotice();

  async function mark(r: Refund) {
    const ok = confirm(
      `Xác nhận đã hoàn ${formatPrice(r.amount)} cho đơn #${r.orderId}?\n\nThao tác này chỉ ghi nhận, không chuyển tiền. Bạn cần hoàn tiền trên trang quản trị ${gateway(r.method)} trước.`,
    );
    if (!ok) return;
    setBusy(r.paymentId);
    try {
      await refundApi.markRefunded(r.paymentId);
      notice.show("success", `Đã ghi nhận hoàn tiền cho đơn #${r.orderId}.`);
      refreshAdminCounts();
      if (pendingOnly && data?.content.length === 1 && page > 0) setPage(page - 1);
      else reload();
    } catch (err) {
      notice.show("error", (err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <PageHeader title="Hoàn tiền" subtitle="Tiền đã thu qua VNPay, MoMo mà shop phải trả lại khách, cũ nhất lên đầu" />
      {notice.node}
      <div className="mb-4 flex w-fit gap-1 rounded-xl border border-border bg-surface p-1">
        {[
          { value: true, label: "Chờ hoàn" },
          { value: false, label: "Tất cả" },
        ].map((t) => (
          <button
            key={t.label}
            onClick={() => {
              setPendingOnly(t.value);
              setPage(0);
            }}
            aria-pressed={pendingOnly === t.value}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
              pendingOnly === t.value ? "bg-primary text-primary-foreground" : "text-muted hover:bg-surface-muted hover:text-foreground"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && <Alert>{error}</Alert>}
      {data && data.content.length === 0 ? (
        <EmptyState>{pendingOnly ? "Không còn khoản nào phải hoàn." : "Chưa có khoản hoàn tiền nào."}</EmptyState>
      ) : (
        <Table loading={loading && !data}>
          <thead>
            <tr>
              <Th>Đơn</Th>
              <Th>Cổng, mã giao dịch</Th>
              <Th className="text-right">Số tiền</Th>
              <Th>Lý do</Th>
              <Th>Thời gian</Th>
              <Th />
            </tr>
          </thead>
          <tbody className={loading ? "opacity-60" : ""}>
            {data?.content.map((r) => (
              <tr key={r.paymentId} className="hover:bg-surface-muted/40">
                <Td>
                  <Link href={`/admin/orders/${r.orderId}`} className="font-semibold hover:text-primary">
                    #{r.orderId}
                  </Link>
                </Td>
                <Td>
                  <p className="font-semibold">{gateway(r.method)}</p>
                  <p className="font-mono text-xs">{r.transactionCode ?? "—"}</p>
                  {r.txnRef && <p className="font-mono text-xs text-muted">Ref: {r.txnRef}</p>}
                </Td>
                <Td className="whitespace-nowrap text-right font-semibold tabular-nums">{formatPrice(r.amount)}</Td>
                <Td className="min-w-40">{r.refundReason ?? "—"}</Td>
                <Td className="whitespace-nowrap text-xs text-muted">
                  <p>Trả: {formatDateTime(r.paidAt)}</p>
                  <p>Yêu cầu hoàn: {formatDateTime(r.refundRequestedAt)}</p>
                </Td>
                <Td className="whitespace-nowrap text-right">
                  {r.refundedAt ? (
                    <span className="text-xs font-semibold text-success">Đã hoàn {formatDateTime(r.refundedAt)}</span>
                  ) : (
                    <button
                      onClick={() => mark(r)}
                      disabled={busy !== null}
                      className="rounded-md bg-primary/10 px-2.5 py-1.5 text-xs font-semibold text-primary hover:bg-primary/20 disabled:opacity-60"
                    >
                      Đánh dấu đã hoàn
                    </button>
                  )}
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <div className="mt-5">
        <Pagination page={page} totalPages={data?.totalPages ?? 0} onChange={setPage} />
      </div>
    </>
  );
}
