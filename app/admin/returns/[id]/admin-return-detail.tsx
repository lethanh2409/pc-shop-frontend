"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { refreshAdminCounts } from "@/lib/admin-ops";
import { ApiError } from "@/lib/api";
import { formatPrice } from "@/lib/catalog";
import { MAX_RETURN_NOTE, RETURN_STATUS, returnApi } from "@/lib/returns";
import type { ReturnRequest, ReturnStatus } from "@/lib/returns";
import { formatDateTime, GATEWAY_NAME, isOnlineMethod } from "@/lib/shop";
import { useAsync } from "@/lib/use-async";
import { ReturnDescription, ReturnHistoryList, ReturnInfo, ReturnItems, ReturnProgress, ReturnStatusBadge } from "@/components/return-ui";
import { Alert, Button, Field, Spinner, TextareaField } from "@/components/ui";
import { useNotice } from "../../table";

export function AdminReturnDetail() {
  const { id } = useParams<{ id: string }>();
  const { data: r, error, loading, reload } = useAsync(`admin-return:${id}`, () => returnApi.byIdAdmin(id));
  const notice = useNotice();

  if (error) return <Alert>{error}</Alert>;
  if (loading && !r) return <Spinner className="h-6 w-6 text-muted" />;
  if (!r) return null;

  const card = "rounded-xl border border-border bg-surface p-5";
  return (
    <>
      <div className="mb-5">
        <Link href="/admin/returns" className="text-sm text-muted hover:text-primary">
          ← Danh sách yêu cầu
        </Link>
        <h1 className="mt-1 flex flex-wrap items-center gap-3 text-2xl font-bold tracking-tight">
          Yêu cầu #{r.id} <ReturnStatusBadge status={r.status} />
        </h1>
        <p className="text-sm text-muted">
          Gửi lúc {formatDateTime(r.createdAt)} ·{" "}
          <Link href={`/admin/orders/${r.orderId}`} className="font-semibold text-primary hover:underline">
            Đơn #{r.orderId}
          </Link>
          {r.userId && (
            <>
              {" · "}
              <Link href={`/admin/users/${r.userId}`} className="font-semibold text-primary hover:underline">
                Xem khách hàng
              </Link>
            </>
          )}
        </p>
      </div>
      {notice.node}

      <div className={`mb-6 ${card}`}>
        <ReturnProgress request={r} />
      </div>

      {(r.status === "REQUESTED" || r.status === "APPROVED" || r.status === "RECEIVED") && (
        <Process
          key={r.status}
          request={r}
          onConflict={(message) => {
            notice.show("error", message);
            refreshAdminCounts();
            reload();
          }}
          onDone={(status) => {
            notice.show("success", `Đã chuyển yêu cầu sang “${RETURN_STATUS[status].label}”.`);
            refreshAdminCounts();
            reload();
          }}
        />
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className={card}>
            <h2 className="mb-1 font-semibold">Sản phẩm</h2>
            <ReturnItems request={r} />
          </section>
          <section className={card}>
            <h2 className="mb-2 font-semibold">Mô tả của khách</h2>
            <ReturnDescription request={r} />
          </section>
        </div>
        <div className="space-y-6">
          <section className={card}>
            <h2 className="mb-3 font-semibold">Thông tin yêu cầu</h2>
            <ReturnInfo request={r} />
          </section>
          <section className={card}>
            <h2 className="mb-4 font-semibold">Lịch sử</h2>
            <ReturnHistoryList request={r} />
          </section>
        </div>
      </div>
    </>
  );
}

const STEP: Partial<Record<ReturnStatus, { next: ReturnStatus; label: string; hint: string; placeholder: string }>> = {
  REQUESTED: {
    next: "APPROVED",
    label: "Duyệt yêu cầu",
    hint: "Khách nhận email kèm lời nhắn. Nên ghi địa chỉ nhận hàng.",
    placeholder: "vd: Gửi hàng về 123 Đường Mẫu, Quận 1, TP.HCM",
  },
  APPROVED: {
    next: "RECEIVED",
    label: "Đã nhận hàng",
    hint: "Kiện hàng đã về shop, bắt đầu kiểm tra. Chưa thay đổi kho và tiền.",
    placeholder: "Lời nhắn cho khách (không bắt buộc)",
  },
  RECEIVED: {
    next: "COMPLETED",
    label: "Hoàn tất",
    hint: "Kho và tiền chỉ thay đổi ở bước này. Không hoàn tác được.",
    placeholder: "Lời nhắn cho khách",
  },
};

function Process({
  request: r,
  onDone,
  onConflict,
}: {
  request: ReturnRequest;
  onDone: (status: ReturnStatus) => void;
  /** 409: the customer cancelled meanwhile, another admin was faster, or no stock for an exchange. */
  onConflict: (message: string) => void;
}) {
  const step = STEP[r.status]!;
  const completing = r.status === "RECEIVED";
  const refunding = completing && r.type === "REFUND";
  const [note, setNote] = useState("");
  const [amount, setAmount] = useState("");
  /** Request item id → units that can be sold again. */
  const [restock, setRestock] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState<"next" | "reject" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(kind: "next" | "reject", action: () => Promise<unknown>) {
    setBusy(kind);
    setError(null);
    try {
      await action();
      // Stays busy: this step is over, and its form is replaced once the request is loaded again.
      onDone(kind === "next" ? step.next : "REJECTED");
    } catch (err) {
      setBusy(null);
      if (err instanceof ApiError && err.status === 409) onConflict(err.message);
      else setError((err as Error).message);
    }
  }

  function next() {
    const text = note.trim();
    if (r.status === "REQUESTED") return run("next", () => returnApi.approve(r.id, text || undefined));
    if (r.status === "APPROVED") return run("next", () => returnApi.receive(r.id, text || undefined));

    const restocks: { itemId: number; quantity: number }[] = [];
    if (r.type !== "REPAIR") {
      for (const it of r.items) {
        const n = Number(restock[it.id] || 0);
        if (!Number.isInteger(n) || n < 0 || n > it.quantity) return setError(`Số lượng nhập lại của “${it.productName}” phải từ 0 đến ${it.quantity}.`);
        if (n > 0) restocks.push({ itemId: it.id, quantity: n });
      }
    }
    let refundAmount: number | null = null;
    const typed = amount.replace(/[.,\s]/g, "");
    if (refunding && typed) {
      if (!/^\d+$/.test(typed)) return setError("Số tiền hoàn không hợp lệ.");
      refundAmount = Number(typed);
      if (r.refundAmount !== null && refundAmount > r.refundAmount) return setError(`Số tiền hoàn không được vượt quá ${formatPrice(r.refundAmount)}.`);
      if (refundAmount === r.refundAmount) refundAmount = null;
      else if (!text) return setError("Hoàn ít hơn số đã tính thì cần ghi lý do vào lời nhắn.");
    }
    const paid = refundAmount ?? r.refundAmount;
    const where = isOnlineMethod(r.paymentMethod) ? `trên trang quản trị ${GATEWAY_NAME[r.paymentMethod]}` : "bằng chuyển khoản";
    const message = refunding
      ? `Bạn đã hoàn ${paid !== null ? formatPrice(paid) : "tiền"} cho khách ${where} chưa?\n\nHệ thống chỉ ghi nhận, không tự chuyển tiền.`
      : r.type === "EXCHANGE"
        ? "Hoàn tất đổi hàng? Hàng mới sẽ được xuất kho cho khách."
        : "Hoàn tất yêu cầu bảo hành?";
    if (!confirm(message)) return;
    run("next", () => returnApi.complete(r.id, { restocks, refundAmount, note: text || null }));
  }

  function reject() {
    const text = note.trim();
    if (!text) return setError("Ghi lý do từ chối vào lời nhắn, khách sẽ nhận qua email.");
    if (!confirm("Từ chối yêu cầu này?")) return;
    run("reject", () => returnApi.reject(r.id, text));
  }

  return (
    <fieldset disabled={busy !== null} className="mb-6 min-w-0 space-y-4 rounded-xl border border-primary/30 bg-primary/5 p-5">
      <h2 className="font-semibold">Xử lý yêu cầu</h2>
      {error && <Alert>{error}</Alert>}

      {completing && r.type !== "REPAIR" && (
        <div>
          <p className="text-sm font-medium">Nhập lại kho</p>
          <p className="text-xs text-muted">Số lượng còn bán lại được. Hàng lỗi thì để 0.</p>
          <ul className="mt-2 space-y-2">
            {r.items.map((it) => (
              <li key={it.id} className="flex items-center justify-between gap-3 text-sm">
                <span className="line-clamp-1">{it.productName}</span>
                <span className="flex shrink-0 items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    max={it.quantity}
                    value={restock[it.id] ?? "0"}
                    onChange={(e) => setRestock((s) => ({ ...s, [it.id]: e.target.value }))}
                    aria-label={`Nhập lại kho ${it.productName}`}
                    className="h-9 w-20 rounded-lg border border-border bg-surface px-2 text-right"
                  />
                  <span className="text-muted">/ {it.quantity}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {refunding && (
        <Field
          label="Số tiền hoàn"
          name="refundAmount"
          inputMode="numeric"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder={r.refundAmount !== null ? formatPrice(r.refundAmount) : ""}
          hint="Để trống để hoàn đúng số đã tính. Chỉ được giảm, và phải ghi lý do."
        />
      )}
      <TextareaField
        label="Lời nhắn cho khách"
        name="note"
        rows={2}
        maxLength={MAX_RETURN_NOTE}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder={step.placeholder}
        hint={step.hint}
      />
      <div className="flex flex-wrap gap-3">
        <Button onClick={next} loading={busy === "next"}>
          {step.label}
        </Button>
        <Button variant="outline" onClick={reject} loading={busy === "reject"} className="text-danger">
          Từ chối
        </Button>
      </div>
    </fieldset>
  );
}
