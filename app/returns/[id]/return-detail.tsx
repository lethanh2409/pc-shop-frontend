"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { ApiError } from "@/lib/api";
import { returnApi } from "@/lib/returns";
import { formatDateTime } from "@/lib/shop";
import { useAsync } from "@/lib/use-async";
import { ReturnDescription, ReturnHistoryList, ReturnInfo, ReturnItems, ReturnProgress, ReturnStatusBadge } from "@/components/return-ui";
import { Alert, Button, Spinner } from "@/components/ui";

export function ReturnDetail() {
  const { id } = useParams<{ id: string }>();
  const { data: r, error, loading, reload } = useAsync(`my-return:${id}`, () =>
    returnApi.mineById(id).catch((err) => {
      if (err instanceof ApiError && err.status === 404) return null;
      throw err;
    }),
  );
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  async function cancel() {
    if (!r || !confirm("Huỷ yêu cầu này?")) return;
    setBusy(true);
    setActionError(null);
    try {
      await returnApi.cancelMine(r.id);
    } catch (err) {
      setActionError((err as Error).message);
    } finally {
      setBusy(false);
      reload(); // on 409 the shop moved the request on: show its real state
    }
  }

  if (loading && !r) {
    return (
      <div className="grid min-h-[40vh] place-items-center text-muted">
        <Spinner className="h-6 w-6" />
      </div>
    );
  }
  if (error) return <Alert>{error}</Alert>;
  if (!r) {
    return (
      <div className="py-20 text-center">
        <h1 className="text-xl font-bold">Không tìm thấy yêu cầu</h1>
        <Link href="/returns" className="mt-4 inline-block font-semibold text-primary hover:underline">
          ← Đổi trả & bảo hành
        </Link>
      </div>
    );
  }

  // The shop puts the shipping address in the approval note.
  const approval = r.history.findLast((h) => h.status === "APPROVED")?.note;

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/returns" className="text-sm text-muted hover:text-primary">
            ← Đổi trả & bảo hành
          </Link>
          <h1 className="mt-1 flex flex-wrap items-center gap-3 text-2xl font-bold tracking-tight">
            Yêu cầu #{r.id} <ReturnStatusBadge status={r.status} />
          </h1>
          <p className="text-sm text-muted">
            Gửi lúc {formatDateTime(r.createdAt)} ·{" "}
            <Link href={`/orders/${r.orderId}`} className="font-semibold text-primary hover:underline">
              Xem đơn #{r.orderId}
            </Link>
          </p>
        </div>
        {(r.status === "REQUESTED" || r.status === "APPROVED") && (
          <Button variant="outline" onClick={cancel} loading={busy} className="text-danger">
            Huỷ yêu cầu
          </Button>
        )}
      </div>
      {actionError && (
        <div className="mb-4">
          <Alert>{actionError}</Alert>
        </div>
      )}
      {r.status === "APPROVED" && (
        <div className="mb-6 rounded-2xl border border-primary/30 bg-primary/5 p-5">
          <p className="font-bold">Yêu cầu đã được duyệt, vui lòng gửi hàng về shop</p>
          <p className="mt-1 whitespace-pre-line break-words text-sm">{approval || "Gọi hotline 1900 0000 để biết địa chỉ nhận hàng."}</p>
        </div>
      )}

      <div className="mb-6 rounded-2xl border border-border bg-surface p-5">
        <ReturnProgress request={r} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="mb-1 font-semibold">Sản phẩm</h2>
            <ReturnItems request={r} linkProducts />
          </section>
          <section className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="mb-2 font-semibold">Mô tả của bạn</h2>
            <ReturnDescription request={r} />
          </section>
        </div>
        <div className="space-y-6">
          <section className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="mb-3 font-semibold">Thông tin yêu cầu</h2>
            <ReturnInfo request={r} />
          </section>
          <section className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="mb-4 font-semibold">Lịch sử xử lý</h2>
            <ReturnHistoryList request={r} />
          </section>
        </div>
      </div>
    </>
  );
}
