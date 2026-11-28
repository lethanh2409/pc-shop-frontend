"use client";

import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";
import { ApiError } from "@/lib/api";
import { formatDateTime, inventoryApi } from "@/lib/shop";
import type { Inventory } from "@/lib/shop";
import { useAsync } from "@/lib/use-async";
import { Alert, Button, Field, Spinner } from "@/components/ui";
import { StockChange, StockTypeBadge, TxReference } from "../inventory/stock-history";

type Mode = "import" | "adjust";

export function InventoryPanel({ productId, onChanged }: { productId: number; onChanged: () => void }) {
  const { data, error, loading } = useAsync(`inv:${productId}`, () => inventoryApi.get(productId));
  const [inv, setInv] = useState<Inventory | null>(null);
  const [mode, setMode] = useState<Mode>("import");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [historyTick, setHistoryTick] = useState(0);
  const history = useAsync(`inv-history:${productId}:${historyTick}`, () => inventoryApi.history({ productId, page: 0, size: 5 }));

  const current = inv ?? data;

  async function submit(e: FormEvent) {
    e.preventDefault();
    const n = Number(amount);
    const errs: Record<string, string> = {};
    if (mode === "import") {
      if (!Number.isInteger(n) || n < 1 || n > 100000) errs.amount = "Số lượng từ 1 đến 100.000";
    } else {
      if (!Number.isInteger(n) || n === 0 || Math.abs(n) > 100000) errs.amount = "Số nguyên khác 0, từ -100.000 đến 100.000";
      else if (current && current.quantity + n < current.reservedQuantity)
        errs.amount = `Không thể giảm dưới số đang giữ cho đơn (${current.reservedQuantity})`;
      if (!note.trim()) errs.note = "Vui lòng ghi lý do điều chỉnh";
    }
    if (note.length > 255) errs.note = "Tối đa 255 ký tự";
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setSaving(true);
    setFormError(null);
    setSuccess(null);
    try {
      if (mode === "import") await inventoryApi.import(productId, n, note.trim() || undefined);
      else await inventoryApi.adjust(productId, n, note.trim());
      // Refetch rather than trust the response shape.
      setInv(await inventoryApi.get(productId));
      setSuccess(mode === "import" ? `Đã nhập thêm ${n} sản phẩm.` : `Đã điều chỉnh ${n > 0 ? "+" : ""}${n}.`);
      setAmount("");
      setNote("");
      setHistoryTick((t) => t + 1);
      onChanged();
    } catch (err) {
      if (err instanceof ApiError) {
        const fe = err.fieldErrors;
        setErrors({ amount: fe.quantity ?? fe.delta ?? "", note: fe.note ?? "" });
      }
      setFormError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  if (error) return <Alert>{error}</Alert>;
  if (loading && !current) return <Spinner className="h-5 w-5 text-muted" />;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-3 text-center">
        <Stat label="Trong kho" value={current?.quantity ?? 0} />
        <Stat label="Đang giữ cho đơn" value={current?.reservedQuantity ?? 0} />
        <Stat label="Còn bán được" value={current?.availableQuantity ?? 0} highlight />
      </div>

      <div className="flex gap-1 rounded-lg bg-surface-muted p-1">
        {(["import", "adjust"] as Mode[]).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => {
              setMode(m);
              setErrors({});
              setFormError(null);
            }}
            className={`flex-1 rounded-md py-2 text-sm font-semibold transition ${
              mode === m ? "bg-surface shadow-sm" : "text-muted hover:text-foreground"
            }`}
          >
            {m === "import" ? "Nhập hàng" : "Điều chỉnh kiểm kho"}
          </button>
        ))}
      </div>

      <form onSubmit={submit} noValidate className="space-y-4">
        {formError && <Alert>{formError}</Alert>}
        {success && <Alert kind="success">{success}</Alert>}
        <Field
          label={mode === "import" ? "Số lượng nhập" : "Số lượng thay đổi (âm = giảm)"}
          name="amount"
          inputMode="numeric"
          required
          value={amount}
          onChange={(e) => setAmount(e.target.value.replace(mode === "import" ? /\D/g : /[^\d-]/g, ""))}
          error={errors.amount || undefined}
          placeholder={mode === "import" ? "vd: 10" : "vd: -1"}
        />
        <Field
          label={mode === "import" ? "Ghi chú" : "Lý do"}
          name="note"
          required={mode === "adjust"}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          error={errors.note || undefined}
          placeholder={mode === "import" ? "vd: Nhập hàng PO-001" : "vd: Hàng lỗi khi kiểm kho"}
        />
        <div className="flex justify-end">
          <Button type="submit" loading={saving}>
            {mode === "import" ? "Nhập hàng" : "Điều chỉnh"}
          </Button>
        </div>
      </form>
      <p className="text-xs text-muted">
        Hết hàng sản phẩm tự chuyển sang “Hết hàng”; nhập thêm sẽ tự mở bán lại.
      </p>

      <div className="border-t border-border pt-4">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-sm font-semibold">Giao dịch gần đây</h3>
          <Link href={`/admin/inventory?productId=${productId}`} className="text-xs font-semibold text-primary hover:underline">
            Xem tất cả →
          </Link>
        </div>
        {history.error ? (
          <p className="text-sm text-danger">{history.error}</p>
        ) : !history.data ? (
          <Spinner className="h-4 w-4 text-muted" />
        ) : history.data.content.length === 0 ? (
          <p className="text-sm text-muted">Chưa có giao dịch kho.</p>
        ) : (
          <ul className="divide-y divide-border text-sm">
            {history.data.content.map((tx) => (
              <li key={tx.id} className="flex items-start gap-3 py-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <StockTypeBadge type={tx.type} />
                    <span className="text-xs text-muted">{formatDateTime(tx.createdAt)}</span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-muted">
                    {tx.note}
                    {tx.note && tx.referenceType ? " · " : ""}
                    <TxReference tx={tx} />
                    {tx.createdBy ? ` · @${tx.createdBy}` : ""}
                  </p>
                </div>
                <StockChange value={tx.stockChange} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, highlight }: { label: string; value: number; highlight?: boolean }) {
  return (
    <div className={`rounded-xl border p-3 ${highlight ? "border-primary/30 bg-primary/5" : "border-border"}`}>
      <p className={`text-2xl font-bold tabular-nums ${highlight ? "text-primary" : ""}`}>{value}</p>
      <p className="text-xs text-muted">{label}</p>
    </div>
  );
}
