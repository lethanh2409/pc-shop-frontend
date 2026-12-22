"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import type { FormEvent } from "react";
import { ApiError } from "@/lib/api";
import { formatPrice } from "@/lib/catalog";
import {
  MAX_RETURN_DESCRIPTION,
  MAX_RETURN_IMAGES,
  RETURN_REASON,
  RETURN_TYPE,
  RETURN_TYPES,
  returnApi,
  returnWindowPassed,
} from "@/lib/returns";
import type { ReturnReason, ReturnType } from "@/lib/returns";
import { isOnlineMethod, orderApi } from "@/lib/shop";
import type { Order } from "@/lib/shop";
import { useAsync } from "@/lib/use-async";
import { ImageListInput } from "@/components/image-upload";
import { QuantityStepper } from "@/components/quantity-stepper";
import { Alert, Button, Field, RemoteImage, SelectField, Spinner, TextareaField } from "@/components/ui";

export function ReturnRequestForm() {
  const { id } = useParams<{ id: string }>();
  const { data: order, error, loading } = useAsync(`return-order:${id}`, () =>
    orderApi.mineById(id).catch((err) => {
      if (err instanceof ApiError && err.status === 404) return null;
      throw err;
    }),
  );

  if (error) return <Alert>{error}</Alert>;
  if (loading && !order) {
    return (
      <div className="grid min-h-[40vh] place-items-center text-muted">
        <Spinner className="h-6 w-6" />
      </div>
    );
  }
  if (!order) {
    return (
      <div className="py-20 text-center">
        <h1 className="text-xl font-bold">Không tìm thấy đơn hàng</h1>
        <Link href="/orders" className="mt-4 inline-block font-semibold text-primary hover:underline">
          ← Đơn hàng của tôi
        </Link>
      </div>
    );
  }
  return (
    <>
      <Link href={`/orders/${order.id}`} className="text-sm text-muted hover:text-primary">
        ← Đơn {order.code}
      </Link>
      <h1 className="mb-5 mt-1 text-2xl font-bold tracking-tight">Yêu cầu đổi trả / bảo hành</h1>
      {order.status === "COMPLETED" ? <Form order={order} /> : <Alert>Chỉ đơn đã hoàn thành mới tạo được yêu cầu đổi trả hoặc bảo hành.</Alert>}
    </>
  );
}

function Form({ order }: { order: Order }) {
  const router = useRouter();
  const lines = order.items.flatMap((i) => (i.id === undefined ? [] : [{ ...i, id: i.id }]));
  const [expired] = useState(() => new Set(RETURN_TYPES.filter((t) => returnWindowPassed(t, order))));
  const [type, setType] = useState<ReturnType | null>(() => RETURN_TYPES.find((t) => !expired.has(t)) ?? null);
  const [reason, setReason] = useState<ReturnReason>("DEFECTIVE");
  /** Order line id → quantity; absent = not selected. */
  const [qty, setQty] = useState<Record<number, number>>(() => (lines.length === 1 ? { [lines[0].id]: 1 } : {}));
  const [description, setDescription] = useState("");
  const [account, setAccount] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const needsAccount = type === "REFUND" && !isOnlineMethod(order.paymentMethod);

  function chooseType(t: ReturnType) {
    setType(t);
    if (!RETURN_TYPE[t].reasons.includes(reason)) setReason(RETURN_TYPE[t].reasons[0]);
  }

  /** A field that was just corrected must not keep its old error until the next submit. */
  const clearError = (field: string) => setErrors((e) => ({ ...e, [field]: "" }));

  function toggle(id: number, on: boolean) {
    clearError("items");
    setQty((q) => {
      const next = { ...q };
      if (on) next[id] = 1;
      else delete next[id];
      return next;
    });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!type) return;
    const items = Object.entries(qty).map(([id, quantity]) => ({ orderItemId: Number(id), quantity }));
    const errs: Record<string, string> = {};
    if (!items.length) errs.items = "Chọn ít nhất một sản phẩm";
    if (!description.trim()) errs.description = "Vui lòng mô tả tình trạng sản phẩm";
    if (needsAccount && !account.trim()) errs.refundAccount = "Vui lòng nhập tài khoản nhận tiền";
    setErrors(errs);
    setError(null);
    if (Object.keys(errs).length) return;
    setSaving(true);
    try {
      const r = await returnApi.create(order.id, {
        type,
        reason,
        description: description.trim(),
        items,
        ...(needsAccount ? { refundAccount: account.trim() } : {}),
        imageUrls: images,
      });
      router.replace(`/returns/${r.id}`);
    } catch (err) {
      if (err instanceof ApiError) setErrors(err.fieldErrors);
      setError((err as Error).message);
      setSaving(false);
    }
  }

  if (!lines.length) return <Alert>Không tạo được yêu cầu cho đơn này trên website. Vui lòng gọi hotline 1900 0000.</Alert>;
  if (!type) return <Alert>Đơn hàng đã quá thời hạn đổi trả và bảo hành.</Alert>;

  const card = "rounded-2xl border border-border bg-surface p-5";

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <section className={card}>
        <h2 className="mb-3 font-semibold">Bạn muốn</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {RETURN_TYPES.map((t) => {
            const off = expired.has(t);
            return (
              <label
                key={t}
                className={`rounded-xl border p-4 text-sm transition ${
                  off
                    ? "cursor-not-allowed border-border opacity-50"
                    : type === t
                      ? "cursor-pointer border-primary bg-primary/5"
                      : "cursor-pointer border-border hover:border-primary/50"
                }`}
              >
                <span className="flex items-center gap-2 font-semibold">
                  <input type="radio" name="type" className="accent-primary" checked={type === t} disabled={off} onChange={() => chooseType(t)} />
                  {RETURN_TYPE[t].label}
                </span>
                <span className="mt-1 block text-muted">{RETURN_TYPE[t].hint}</span>
                <span className="mt-1 block text-xs text-muted">
                  {off ? `Đã quá hạn (${RETURN_TYPE[t].window})` : `Áp dụng ${RETURN_TYPE[t].window} từ khi đơn hoàn tất`}
                </span>
              </label>
            );
          })}
        </div>
      </section>

      <section className={card}>
        <h2 className="font-semibold">Sản phẩm</h2>
        <ul className="divide-y divide-border">
          {lines.map((it) => {
            const selected = qty[it.id] !== undefined;
            return (
              <li key={it.id} className="flex flex-wrap items-center gap-3 py-3">
                <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                  <input
                    type="checkbox"
                    className="h-4 w-4 shrink-0 accent-primary"
                    checked={selected}
                    onChange={(e) => toggle(it.id, e.target.checked)}
                  />
                  <RemoteImage src={it.thumbnail} alt="" className="h-14 w-14 shrink-0 rounded-lg border border-border bg-white" />
                  <span className="min-w-0">
                    <span className="line-clamp-2 font-medium">{it.productName}</span>
                    <span className="text-sm text-muted">
                      {formatPrice(it.unitPrice)} × {it.quantity}
                    </span>
                  </span>
                </label>
                {selected && it.quantity > 1 && (
                  <QuantityStepper value={qty[it.id]} min={1} max={it.quantity} onChange={(n) => setQty((q) => ({ ...q, [it.id]: n }))} />
                )}
              </li>
            );
          })}
        </ul>
        {errors.items && <p className="text-sm text-danger">{errors.items}</p>}
      </section>

      <section className={`${card} space-y-4`}>
        <SelectField
          label="Lý do"
          name="reason"
          required
          value={reason}
          onChange={(e) => setReason(e.target.value as ReturnReason)}
          error={errors.reason}
          hint={reason === "CHANGED_MIND" ? "Trả hàng vì đổi ý bị trừ phí 10%." : undefined}
        >
          {RETURN_TYPE[type].reasons.map((r) => (
            <option key={r} value={r}>
              {RETURN_REASON[r]}
            </option>
          ))}
        </SelectField>
        <TextareaField
          label="Mô tả chi tiết"
          name="description"
          required
          rows={4}
          maxLength={MAX_RETURN_DESCRIPTION}
          value={description}
          onChange={(e) => {
            setDescription(e.target.value);
            clearError("description");
          }}
          error={errors.description}
          placeholder="vd: Máy không lên hình, đã thử đổi dây cáp"
        />
        <ImageListInput label="Ảnh minh hoạ" value={images} onChange={setImages} purpose="RETURN" max={MAX_RETURN_IMAGES} error={errors.imageUrls} />
        {needsAccount && (
          <Field
            label="Tài khoản nhận tiền hoàn"
            name="refundAccount"
            required
            maxLength={255}
            value={account}
            onChange={(e) => {
              setAccount(e.target.value);
              clearError("refundAccount");
            }}
            error={errors.refundAccount}
            placeholder="Ngân hàng, số tài khoản, tên chủ tài khoản"
          />
        )}
        {type === "REFUND" && (
          <p className="text-sm text-muted">
            Tiền hoàn tính theo giá đã mua, trừ phần mã giảm giá, không gồm phí vận chuyển.
            {!needsAccount && " Tiền được hoàn về phương thức bạn đã thanh toán."}
          </p>
        )}
      </section>

      {error && <Alert>{error}</Alert>}
      <div className="flex justify-end">
        <Button type="submit" loading={saving}>
          Gửi yêu cầu
        </Button>
      </div>
    </form>
  );
}
