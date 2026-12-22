"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { addressApi } from "@/lib/account";
import type { Address, AddressInput } from "@/lib/account";
import { ApiError } from "@/lib/api";
import { Alert, Button, Field } from "./ui";

export function validateAddress(a: AddressInput): Record<string, string> {
  const e: Record<string, string> = {};
  if (!a.receiverName.trim()) e.receiverName = "Vui lòng nhập tên người nhận";
  else if (a.receiverName.length > 100) e.receiverName = "Tối đa 100 ký tự";
  if (!/^\+?\d{9,14}$/.test(a.phone.trim())) e.phone = "Số điện thoại gồm 9–14 chữ số";
  if (!a.province.trim()) e.province = "Vui lòng nhập tỉnh/thành phố";
  else if (a.province.length > 100) e.province = "Tối đa 100 ký tự";
  if (!a.ward.trim()) e.ward = "Vui lòng nhập phường/xã";
  else if (a.ward.length > 100) e.ward = "Tối đa 100 ký tự";
  if (!a.detail.trim()) e.detail = "Vui lòng nhập số nhà, tên đường";
  else if (a.detail.length > 255) e.detail = "Tối đa 255 ký tự";
  return e;
}

/**
 * Create or edit an address in the book.
 *
 * `embedded`: the form sits inside another <form> (checkout). HTML forbids nested forms: the
 * browser would submit the inner one natively (a GET reload with the fields in the URL) instead
 * of calling onSubmit. Embedded, it renders a <div> and saves from a plain button click.
 */
export function AddressForm({
  address,
  defaults,
  onSaved,
  embedded = false,
}: {
  address?: Address | null;
  defaults?: Partial<AddressInput>;
  onSaved: (a: Address) => void;
  embedded?: boolean;
}) {
  const [form, setForm] = useState<AddressInput>({
    receiverName: address?.receiverName ?? defaults?.receiverName ?? "",
    phone: address?.phone ?? defaults?.phone ?? "",
    province: address?.province ?? "",
    ward: address?.ward ?? "",
    detail: address?.detail ?? "",
    isDefault: address?.isDefault ?? false,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = (k: keyof AddressInput) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e?: FormEvent) {
    e?.preventDefault();
    const trimmed: AddressInput = {
      receiverName: form.receiverName.trim(),
      phone: form.phone.trim(),
      province: form.province.trim(),
      ward: form.ward.trim(),
      detail: form.detail.trim(),
    };
    const errs = validateAddress(trimmed);
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setSaving(true);
    setError(null);
    try {
      let saved: Address;
      if (address) {
        saved = await addressApi.update(address.id, trimmed);
        if (form.isDefault && !address.isDefault) await addressApi.setDefault(address.id);
      } else {
        saved = await addressApi.create({ ...trimmed, isDefault: !!form.isDefault });
      }
      onSaved(saved);
    } catch (err) {
      if (err instanceof ApiError) setErrors(err.fieldErrors);
      setError((err as Error).message);
      setSaving(false);
    }
  }

  const fields = (
    <>
      {error && <Alert>{error}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Họ tên người nhận" name="receiverName" required autoComplete="name" value={form.receiverName} onChange={set("receiverName")} error={errors.receiverName} />
        <Field label="Số điện thoại" name="phone" type="tel" required autoComplete="tel" value={form.phone} onChange={set("phone")} error={errors.phone} />
        <Field label="Tỉnh / Thành phố" name="province" required autoComplete="address-level1" value={form.province} onChange={set("province")} error={errors.province} placeholder="vd: TP. Hồ Chí Minh" />
        <Field label="Phường / Xã" name="ward" required autoComplete="address-level2" value={form.ward} onChange={set("ward")} error={errors.ward} placeholder="vd: Phường Bến Thành" />
      </div>
      <Field label="Số nhà, tên đường" name="detail" required autoComplete="street-address" value={form.detail} onChange={set("detail")} error={errors.detail} placeholder="vd: 12 Lê Lợi" />
      {!address?.isDefault && (
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="h-4 w-4 accent-primary"
            checked={!!form.isDefault}
            onChange={(e) => setForm((f) => ({ ...f, isDefault: e.target.checked }))}
          />
          Đặt làm địa chỉ mặc định
        </label>
      )}
      <div className="flex justify-end">
        <Button type={embedded ? "button" : "submit"} loading={saving} onClick={embedded ? () => submit() : undefined}>
          {address ? "Lưu địa chỉ" : "Thêm địa chỉ"}
        </Button>
      </div>
    </>
  );

  return embedded ? (
    <div className="space-y-4">{fields}</div>
  ) : (
    <form onSubmit={submit} noValidate className="space-y-4">
      {fields}
    </form>
  );
}
