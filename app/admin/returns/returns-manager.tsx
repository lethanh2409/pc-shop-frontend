"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { formatPrice, qs } from "@/lib/catalog";
import { RETURN_REASON, RETURN_STATUS, RETURN_TYPE, RETURN_TYPES, returnApi } from "@/lib/returns";
import type { ReturnStatus } from "@/lib/returns";
import { formatDateTime } from "@/lib/shop";
import { useAsync } from "@/lib/use-async";
import { ReturnStatusBadge } from "@/components/return-ui";
import { Alert, EmptyState, Pagination } from "@/components/ui";
import { PageHeader } from "../admin-shell";
import { Table, Td, Th } from "../table";

const TABS: ("" | ReturnStatus)[] = ["", "REQUESTED", "APPROVED", "RECEIVED", "COMPLETED", "REJECTED", "CANCELLED"];

/** Filters live in the URL so an order can deep-link here (?orderId=…). */
export function ReturnsManager() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const q = {
    status: params.get("status") ?? "",
    type: params.get("type") ?? "",
    orderId: params.get("orderId") ?? "",
    page: Math.max(0, Number(params.get("page") ?? 0) || 0),
  };
  const update = (patch: Partial<typeof q>) => {
    const next = { ...q, page: 0, ...patch };
    router.replace(`${pathname}${qs({ ...next, page: next.page || "" })}`, { scroll: false });
  };
  const { data, error, loading } = useAsync(`admin-returns:${params.toString()}`, () => returnApi.searchAdmin(q));

  return (
    <>
      <PageHeader title="Đổi trả & bảo hành" subtitle={data ? `${data.totalElements} yêu cầu, cũ nhất lên đầu` : undefined} />
      <div className="mb-3 flex gap-1 overflow-x-auto rounded-xl border border-border bg-surface p-1">
        {TABS.map((s) => (
          <button
            key={s || "all"}
            onClick={() => update({ status: s })}
            aria-pressed={q.status === s}
            className={`shrink-0 rounded-lg px-4 py-2 text-sm font-medium transition ${
              q.status === s ? "bg-primary text-primary-foreground" : "text-muted hover:bg-surface-muted hover:text-foreground"
            }`}
          >
            {s ? RETURN_STATUS[s].label : "Tất cả"}
          </button>
        ))}
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-3 text-sm">
        <select
          value={q.type}
          onChange={(e) => update({ type: e.target.value })}
          aria-label="Loại yêu cầu"
          className="h-10 rounded-lg border border-border bg-surface px-2"
        >
          <option value="">Mọi loại</option>
          {RETURN_TYPES.map((t) => (
            <option key={t} value={t}>
              {RETURN_TYPE[t].label}
            </option>
          ))}
        </select>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            update({ orderId: String(new FormData(e.currentTarget).get("orderId") ?? "").replace(/\D/g, "") });
          }}
        >
          <input
            key={q.orderId}
            name="orderId"
            defaultValue={q.orderId}
            inputMode="numeric"
            placeholder="Mã đơn, Enter để lọc"
            aria-label="Mã đơn"
            className="h-10 w-48 rounded-lg border border-border bg-surface px-3 outline-none focus:border-primary"
          />
        </form>
        {(q.type || q.orderId) && (
          <button onClick={() => update({ type: "", orderId: "" })} className="font-semibold text-primary hover:underline">
            Xoá bộ lọc
          </button>
        )}
      </div>

      {error && <Alert>{error}</Alert>}
      {data && data.content.length === 0 ? (
        <EmptyState>Không có yêu cầu nào.</EmptyState>
      ) : (
        <Table loading={loading && !data}>
          <thead>
            <tr>
              <Th>Yêu cầu</Th>
              <Th>Đơn</Th>
              <Th>Lý do</Th>
              <Th className="text-right">Số lượng</Th>
              <Th className="text-right">Tiền hoàn</Th>
              <Th>Ngày gửi</Th>
              <Th>Trạng thái</Th>
            </tr>
          </thead>
          <tbody className={loading ? "opacity-60" : ""}>
            {data?.content.map((r) => (
              <tr key={r.id} className="hover:bg-surface-muted/40">
                <Td>
                  <Link href={`/admin/returns/${r.id}`} className="font-semibold hover:text-primary">
                    #{r.id} · {RETURN_TYPE[r.type]?.label ?? r.type}
                  </Link>
                </Td>
                <Td>
                  <Link href={`/admin/orders/${r.orderId}`} className="hover:text-primary">
                    #{r.orderId}
                  </Link>
                </Td>
                <Td>{RETURN_REASON[r.reason] ?? r.reason}</Td>
                <Td className="text-right tabular-nums">{r.unitCount}</Td>
                <Td className="whitespace-nowrap text-right font-semibold tabular-nums">
                  {r.type === "REFUND" && r.refundAmount !== null ? formatPrice(r.refundAmount) : "—"}
                </Td>
                <Td className="whitespace-nowrap text-muted">{formatDateTime(r.createdAt)}</Td>
                <Td>
                  <ReturnStatusBadge status={r.status} />
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <div className="mt-5">
        <Pagination page={q.page} totalPages={data?.totalPages ?? 0} onChange={(page) => update({ page })} />
      </div>
    </>
  );
}
