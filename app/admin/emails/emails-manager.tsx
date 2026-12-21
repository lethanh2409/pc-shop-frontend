"use client";

import { useState } from "react";
import { OUTBOX_STATUS, OUTBOX_TYPE, outboxApi, refreshAdminCounts } from "@/lib/admin-ops";
import type { OutboxStatus } from "@/lib/admin-ops";
import { formatDateTime } from "@/lib/shop";
import { useAsync } from "@/lib/use-async";
import { Alert, Button, EmptyState, Pagination } from "@/components/ui";
import { PageHeader } from "../admin-shell";
import { Table, Td, Th, useNotice } from "../table";

const TABS: ("" | OutboxStatus)[] = ["FAILED", "PENDING", "DONE", ""];

export function EmailsManager() {
  const [status, setStatus] = useState<"" | OutboxStatus>("FAILED");
  const [type, setType] = useState("");
  const [page, setPage] = useState(0);
  const { data, error, loading, reload } = useAsync(`outbox:${status}:${type}:${page}`, () => outboxApi.search({ status, type, page }));
  const [busy, setBusy] = useState<number | null>(null);
  const notice = useNotice();

  async function retry(id: number) {
    setBusy(id);
    try {
      await outboxApi.retry(id);
      notice.show("success", "Đã đưa vào hàng chờ, email sẽ được gửi trong vài giây.");
      refreshAdminCounts();
      if (status === "FAILED" && data?.content.length === 1 && page > 0) setPage(page - 1);
      else reload();
    } catch (err) {
      notice.show("error", (err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <PageHeader
        title="Email"
        subtitle="Email gửi lỗi được tự thử lại 5 lần trước khi báo lỗi ở đây"
        action={
          <Button variant="outline" onClick={reload} disabled={loading} className="!h-10 text-sm">
            Tải lại
          </Button>
        }
      />
      {notice.node}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex gap-1 overflow-x-auto rounded-xl border border-border bg-surface p-1">
          {TABS.map((s) => (
            <button
              key={s || "all"}
              onClick={() => {
                setStatus(s);
                setPage(0);
              }}
              aria-pressed={status === s}
              className={`shrink-0 rounded-lg px-4 py-2 text-sm font-medium transition ${
                status === s ? "bg-primary text-primary-foreground" : "text-muted hover:bg-surface-muted hover:text-foreground"
              }`}
            >
              {s ? OUTBOX_STATUS[s].label : "Tất cả"}
            </button>
          ))}
        </div>
        <select
          value={type}
          onChange={(e) => {
            setType(e.target.value);
            setPage(0);
          }}
          aria-label="Loại"
          className="h-10 rounded-lg border border-border bg-surface px-2 text-sm"
        >
          <option value="">Mọi loại</option>
          {Object.entries(OUTBOX_TYPE).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </div>

      {error && <Alert>{error}</Alert>}
      {data && data.content.length === 0 ? (
        <EmptyState>{status === "FAILED" ? "Không có email nào gửi lỗi." : "Không có email nào."}</EmptyState>
      ) : (
        <Table loading={loading && !data}>
          <thead>
            <tr>
              <Th>Nội dung</Th>
              <Th>Trạng thái</Th>
              <Th className="text-right">Số lần thử</Th>
              <Th>Thời gian</Th>
              <Th />
            </tr>
          </thead>
          <tbody className={loading ? "opacity-60" : ""}>
            {data?.content.map((m) => {
              const meta = OUTBOX_STATUS[m.status] ?? { label: m.status, className: "bg-muted/15 text-muted" };
              return (
                <tr key={m.id} className="hover:bg-surface-muted/40">
                  <Td className="min-w-60">
                    <p className="font-medium">{m.description || `#${m.id}`}</p>
                    <p className="text-xs text-muted">{OUTBOX_TYPE[m.type] ?? m.type}</p>
                    {m.lastError && m.status !== "DONE" && <p className="mt-1 max-w-md break-words text-xs text-danger">{m.lastError}</p>}
                  </Td>
                  <Td>
                    <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${meta.className}`}>{meta.label}</span>
                  </Td>
                  <Td className="text-right tabular-nums">{m.attempts}</Td>
                  <Td className="whitespace-nowrap text-xs text-muted">
                    <p>Tạo: {formatDateTime(m.createdAt)}</p>
                    {m.completedAt && <p>Xong: {formatDateTime(m.completedAt)}</p>}
                    {m.status === "PENDING" && m.nextAttemptAt && <p>Thử tiếp: {formatDateTime(m.nextAttemptAt)}</p>}
                  </Td>
                  <Td className="text-right">
                    {m.status === "FAILED" && (
                      <button
                        onClick={() => retry(m.id)}
                        disabled={busy !== null}
                        className="whitespace-nowrap rounded-md bg-primary/10 px-2.5 py-1.5 text-xs font-semibold text-primary hover:bg-primary/20 disabled:opacity-60"
                      >
                        Gửi lại
                      </button>
                    )}
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}
      <div className="mt-5">
        <Pagination page={page} totalPages={data?.totalPages ?? 0} onChange={setPage} />
      </div>
    </>
  );
}
