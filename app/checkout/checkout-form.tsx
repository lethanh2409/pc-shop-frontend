"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useCart } from "@/lib/cart-context";
import { formatPrice } from "@/lib/catalog";
import { estimateShipping, orderApi } from "@/lib/shop";
import { Alert, Button, Field, RemoteImage, Spinner, TextareaField } from "@/components/ui";

export function CheckoutForm() {
  const { user } = useAuth();
  const { cart, loading, refresh, setCart } = useCart();
  const router = useRouter();
  const [form, setForm] = useState({
    receiverName: user?.fullName ?? "",
    phone: user?.phone ?? "",
    address: "",
    note: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [placing, setPlacing] = useState(false);

  // Nothing to check out (and not mid-submit) → back to the cart.
  useEffect(() => {
    if (!loading && cart && !placing && (cart.items.length === 0 || cart.hasUnavailableItems)) router.replace("/cart");
  }, [loading, cart, placing, router]);

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    if (errors[k])
      setErrors((prev) => {
        const next = { ...prev };
        delete next[k];
        return next;
      });
  };

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const data = {
      receiverName: form.receiverName.trim(),
      phone: form.phone.trim(),
      address: form.address.trim(),
      note: form.note.trim(),
    };
    const errs: Record<string, string> = {};
    if (!data.receiverName) errs.receiverName = "Vui lòng nhập tên người nhận";
    else if (data.receiverName.length > 100) errs.receiverName = "Tối đa 100 ký tự";
    if (!/^\+?\d{9,14}$/.test(data.phone)) errs.phone = "Số điện thoại gồm 9–14 chữ số";
    if (!data.address) errs.address = "Vui lòng nhập địa chỉ giao hàng";
    else if (data.address.length > 255) errs.address = "Tối đa 255 ký tự";
    if (data.note.length > 1000) errs.note = "Tối đa 1000 ký tự";
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setPlacing(true);
    setError(null);
    try {
      const order = await orderApi.place({
        ...data,
        note: data.note || undefined,
        paymentMethod: "COD",
      });
      // Backend empties the cart after placing the order.
      setCart({ items: [], totalQuantity: 0, subtotal: 0, hasUnavailableItems: false });
      router.replace(order.id ? `/orders/${order.id}?placed=1` : "/orders");
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.fieldErrors);
        // 409: stock/price changed — reload cart so the problem rows show.
        if (err.status === 409) refresh();
      }
      setError((err as Error).message);
      setPlacing(false);
    }
  }

  if (loading || !cart || cart.items.length === 0) {
    return (
      <div className="grid min-h-[40vh] place-items-center text-muted">
        <Spinner className="h-6 w-6" />
      </div>
    );
  }

  const shipping = estimateShipping(cart.subtotal);

  return (
    <>
      <h1 className="mb-5 text-2xl font-bold tracking-tight">Thanh toán</h1>
      <form onSubmit={onSubmit} noValidate className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          {error && <Alert>{error}</Alert>}
          <section className="space-y-4 rounded-2xl border border-border bg-surface p-5">
            <h2 className="font-semibold">Thông tin giao hàng</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Họ tên người nhận"
                name="receiverName"
                required
                autoComplete="name"
                value={form.receiverName}
                onChange={set("receiverName")}
                error={errors.receiverName}
              />
              <Field
                label="Số điện thoại"
                name="phone"
                type="tel"
                required
                autoComplete="tel"
                value={form.phone}
                onChange={set("phone")}
                error={errors.phone}
              />
            </div>
            <Field
              label="Địa chỉ giao hàng"
              name="address"
              required
              autoComplete="street-address"
              placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành"
              value={form.address}
              onChange={set("address")}
              error={errors.address}
            />
            <TextareaField
              label="Ghi chú"
              name="note"
              rows={3}
              placeholder="vd: Giao giờ hành chính, gọi trước khi giao"
              value={form.note}
              onChange={set("note")}
              error={errors.note}
            />
          </section>

          <section className="space-y-3 rounded-2xl border border-border bg-surface p-5">
            <h2 className="font-semibold">Phương thức thanh toán</h2>
            <label className="flex cursor-pointer items-center gap-3 rounded-xl border-2 border-primary bg-primary/5 p-4">
              <input type="radio" name="paymentMethod" checked readOnly className="accent-primary" />
              <div>
                <p className="font-semibold">Thanh toán khi nhận hàng (COD)</p>
                <p className="text-sm text-muted">Trả tiền mặt cho nhân viên giao hàng</p>
              </div>
            </label>
          </section>
        </div>

        <aside className="h-fit space-y-4 rounded-2xl border border-border bg-surface p-5 lg:sticky lg:top-28 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Đơn hàng ({cart.totalQuantity} sản phẩm)</h2>
            <Link href="/cart" className="text-sm font-medium text-primary hover:underline">
              Sửa
            </Link>
          </div>
          <ul className="max-h-72 space-y-3 overflow-y-auto">
            {cart.items.map((it) => (
              <li key={it.productId} className="flex gap-3">
                <div className="relative">
                  <RemoteImage src={it.thumbnail} alt={it.productName} className="h-14 w-14 rounded-lg border border-border bg-white" />
                  <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-ink px-1 text-[11px] font-bold text-white">
                    {it.quantity}
                  </span>
                </div>
                <p className="line-clamp-2 flex-1 text-sm">{it.productName}</p>
                <p className="whitespace-nowrap text-sm font-semibold tabular-nums">{formatPrice(it.lineTotal)}</p>
              </li>
            ))}
          </ul>
          <dl className="space-y-2 border-t border-border pt-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted">Tạm tính</dt>
              <dd className="tabular-nums">{formatPrice(cart.subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Phí vận chuyển</dt>
              <dd className="tabular-nums">{shipping ? formatPrice(shipping) : "Miễn phí"}</dd>
            </div>
            <div className="flex items-baseline justify-between border-t border-border pt-3">
              <dt className="font-semibold">Tổng cộng</dt>
              <dd className="text-xl font-extrabold text-primary tabular-nums">{formatPrice(cart.subtotal + shipping)}</dd>
            </div>
          </dl>
          <Button type="submit" loading={placing} className="h-12 w-full text-base">
            Đặt hàng
          </Button>
          <p className="text-center text-xs text-muted">Tổng tiền cuối cùng được xác nhận khi đặt hàng.</p>
        </aside>
      </form>
    </>
  );
}
