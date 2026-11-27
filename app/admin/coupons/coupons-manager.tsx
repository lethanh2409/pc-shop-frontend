"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { couponApi, couponState } from "@/lib/account";
import type { Coupon, CouponInput, CouponType } from "@/lib/account";
import { ApiError } from "@/lib/api";
import { formatPrice } from "@/lib/catalog";
import { formatDateTime } from "@/lib/shop";
import { useAsync } from "@/lib/use-async";
import { Modal } from "@/components/modal";
import { Alert, Button, EmptyState, Field, Pagination, SelectField } from "@/components/ui";
import { PageHeader } from "../admin-shell";
import { RowActions, Table, Td, Th, useNotice } from "../table";

const describe = (c: Coupon) =>
  c.type === "PERCENT"
    ? `Giảm ${c.value}%${c.maxDiscountAmount ? `, tối đa ${formatPrice(c.maxDiscountAmount)}` : ""}`
    : `Giảm ${formatPrice(c.value)}`;

export function CouponsManager() {
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(0);
  const { data, error, loading, reload } = useAsync(`coupons:${status}:${page}`, () => couponApi.search(status, page));
  const [editing, setEditing] = useState<Coupon | "new" | null>(null);
  const notice = useNotice();

  async function toggle(c: Coupon) {
    const activate = c.status !== "ACTIVE";
    if (!activate && !confirm(`Tắt mã ${c.code}? Khách sẽ không dùng được ngay.`)) return;
    try {
      await couponApi.setActive(c.id, activate);
      notice.show("success", activate ? "Đã bật mã." : "Đã tắt mã.");
      reload();
    } catch (err) {
      notice.show("error", (err as Error).message);
    }
  }

  return (
    <>
      <PageHeader
        title="Mã giảm giá"
        subtitle={data ? `${data.totalElements} mã` : undefined}
        action={<Button onClick={() => setEditing("new")}>+ Tạo mã</Button>}
      />
      {notice.node}

      <div className="mb-4 flex gap-1 rounded-xl border border-border bg-surface p-1 sm:w-fit">
        {[
          ["", "Tất cả"],
          ["ACTIVE", "Đang bật"],
          ["INACTIVE", "Đã tắt"],
        ].map(([v, label]) => (
          <button
            key={v}
            onClick={() => {
              setStatus(v);
              setPage(0);
            }}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
              status === v ? "bg-primary text-primary-foreground" : "text-muted hover:bg-surface-muted hover:text-foreground"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && <Alert>{error}</Alert>}
      {data && data.content.length === 0 ? (
        <EmptyState>Chưa có mã giảm giá nào.</EmptyState>
      ) : (
        <Table loading={loading && !data}>
          <thead>
            <tr>
              <Th>Mã</Th>
              <Th>Ưu đãi</Th>
              <Th>Thời gian</Th>
              <Th className="text-center">Lượt còn</Th>
              <Th>Trạng thái</Th>
              <Th className="text-right">Thao tác</Th>
            </tr>
          </thead>
          <tbody>
            {data?.content.map((c) => {
              const st = couponState(c);
              return (
                <tr key={c.id}>
                  <Td>
                    <code className="rounded bg-surface-muted px-2 py-1 font-mono text-sm font-bold">{c.code}</code>
                  </Td>
                  <Td>
                    <p className="font-medium">{describe(c)}</p>
                    {c.minOrderValue != null && <p className="text-xs text-muted">Đơn từ {formatPrice(c.minOrderValue)}</p>}
                  </Td>
                  <Td className="whitespace-nowrap text-xs text-muted">
                    <p>Từ {formatDateTime(c.startDate)}</p>
                    <p>Đến {formatDateTime(c.endDate)}</p>
                  </Td>
                  <Td className="text-center tabular-nums">{c.remainingUses}</Td>
                  <Td>
                    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${st.cls}`}>{st.label}</span>
                  </Td>
                  <Td>
                    <RowActions onEdit={() => setEditing(c)} active={c.status === "ACTIVE"} onToggle={() => toggle(c)} />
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

      <Modal open={editing !== null} title={editing === "new" ? "Tạo mã giảm giá" : `Sửa mã ${editing?.code ?? ""}`} onClose={() => setEditing(null)}>
        {editing !== null && (
          <CouponForm
            coupon={editing === "new" ? null : editing}
            onDone={(msg) => {
              setEditing(null);
              notice.show("success", msg);
              reload();
            }}
          />
        )}
      </Modal>
    </>
  );
}

/** "2026-11-01T00:00:00" ↔ datetime-local "2026-11-01T00:00" (server time, no zone). */
const toLocalInput = (iso?: string) => (iso ? iso.slice(0, 16) : "");
const fromLocalInput = (v: string) => (v.length === 16 ? `${v}:00` : v);

function CouponForm({ coupon, onDone }: { coupon: Coupon | null; onDone: (msg: string) => void }) {
  const [f, setF] = useState({
    code: coupon?.code ?? "",
    type: (coupon?.type ?? "PERCENT") as CouponType,
    value: coupon ? String(coupon.value) : "",
    startDate: toLocalInput(coupon?.startDate),
    endDate: toLocalInput(coupon?.endDate),
    quantity: coupon ? String(coupon.remainingUses) : "",
    maxDiscountAmount: coupon?.maxDiscountAmount != null ? String(coupon.maxDiscountAmount) : "",
    minOrderValue: coupon?.minOrderValue != null ? String(coupon.minOrderValue) : "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));
  const isNum = (v: string) => v !== "" && !Number.isNaN(Number(v));

  async function submit(e: FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    const code = f.code.trim().toUpperCase();
    if (!/^[A-Za-z0-9_-]{3,50}$/.test(code)) errs.code = "3–50 ký tự: chữ, số, - hoặc _";
    if (!isNum(f.value) || Number(f.value) <= 0) errs.value = "Phải lớn hơn 0";
    else if (f.type === "PERCENT" && Number(f.value) > 100) errs.value = "Phần trăm từ 1 đến 100";
    if (!f.startDate) errs.startDate = "Chọn ngày bắt đầu";
    if (!f.endDate) errs.endDate = "Chọn ngày kết thúc";
    else if (f.startDate && f.endDate <= f.startDate) errs.endDate = "Phải sau ngày bắt đầu";
    if (!/^\d+$/.test(f.quantity)) errs.quantity = "Số nguyên ≥ 0";
    if (f.type === "PERCENT" && f.maxDiscountAmount && (!isNum(f.maxDiscountAmount) || Number(f.maxDiscountAmount) <= 0))
      errs.maxDiscountAmount = "Phải lớn hơn 0";
    if (f.minOrderValue && (!isNum(f.minOrderValue) || Number(f.minOrderValue) < 0)) errs.minOrderValue = "Không hợp lệ";
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const body: CouponInput = {
      code,
      type: f.type,
      value: Number(f.value),
      startDate: fromLocalInput(f.startDate),
      endDate: fromLocalInput(f.endDate),
      quantity: Number(f.quantity),
    };
    if (f.type === "PERCENT" && f.maxDiscountAmount) body.maxDiscountAmount = Number(f.maxDiscountAmount);
    else if (coupon?.maxDiscountAmount != null) body.clearMaxDiscountAmount = true;
    if (f.minOrderValue) body.minOrderValue = Number(f.minOrderValue);
    else if (coupon?.minOrderValue != null) body.clearMinOrderValue = true;

    if (coupon) {
      // Used coupons reject changes to code/type/value — only send them if they changed.
      if (body.code === coupon.code) delete body.code;
      if (body.type === coupon.type) delete body.type;
      if (body.value === coupon.value) delete body.value;
    }

    setSaving(true);
    setError(null);
    try {
      if (coupon) await couponApi.update(coupon.id, body);
      else await couponApi.create(body);
      onDone(coupon ? "Đã cập nhật mã." : "Đã tạo mã.");
    } catch (err) {
      if (err instanceof ApiError) setErrors(err.fieldErrors);
      setError((err as Error).message);
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {error && <Alert>{error}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Mã"
          name="code"
          required
          value={f.code}
          onChange={(e) => setF((s) => ({ ...s, code: e.target.value.toUpperCase() }))}
          error={errors.code}
          placeholder="SALE10"
          className="font-mono uppercase"
        />
        <SelectField label="Loại" name="type" value={f.type} onChange={set("type")}>
          <option value="PERCENT">Giảm theo %</option>
          <option value="FIXED">Giảm số tiền cố định</option>
        </SelectField>
        <Field
          label={f.type === "PERCENT" ? "Phần trăm giảm (%)" : "Số tiền giảm (VND)"}
          name="value"
          required
          inputMode="decimal"
          value={f.value}
          onChange={set("value")}
          error={errors.value}
          hint={f.type === "FIXED" && isNum(f.value) ? formatPrice(Number(f.value)) : undefined}
        />
        {f.type === "PERCENT" ? (
          <Field
            label="Giảm tối đa (VND)"
            name="maxDiscountAmount"
            inputMode="numeric"
            value={f.maxDiscountAmount}
            onChange={set("maxDiscountAmount")}
            error={errors.maxDiscountAmount}
            hint="Bỏ trống nếu không giới hạn"
          />
        ) : (
          <div />
        )}
        <Field label="Bắt đầu" name="startDate" type="datetime-local" required value={f.startDate} onChange={set("startDate")} error={errors.startDate} />
        <Field label="Kết thúc" name="endDate" type="datetime-local" required value={f.endDate} onChange={set("endDate")} error={errors.endDate} />
        <Field
          label={coupon ? "Số lượt còn lại" : "Tổng số lượt"}
          name="quantity"
          required
          inputMode="numeric"
          value={f.quantity}
          onChange={set("quantity")}
          error={errors.quantity}
        />
        <Field
          label="Đơn tối thiểu (VND)"
          name="minOrderValue"
          inputMode="numeric"
          value={f.minOrderValue}
          onChange={set("minOrderValue")}
          error={errors.minOrderValue}
          hint="Bỏ trống nếu không yêu cầu"
        />
      </div>
      <p className="text-xs text-muted">
        Mỗi khách dùng một mã một lần. Mã đã có người dùng thì không đổi được mã, loại và giá trị.
      </p>
      <div className="flex justify-end">
        <Button type="submit" loading={saving}>
          {coupon ? "Lưu thay đổi" : "Tạo mã"}
        </Button>
      </div>
    </form>
  );
}
