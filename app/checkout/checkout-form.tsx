"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { addressApi, couponApi, MAX_ADDRESSES } from "@/lib/account";
import type { CouponPreview } from "@/lib/account";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useCart } from "@/lib/cart-context";
import { formatPrice } from "@/lib/catalog";
import { estimateShipping, orderApi, VNPAY_PAY_WINDOW_MIN } from "@/lib/shop";
import type { PaymentMethod } from "@/lib/shop";
import { useAsync } from "@/lib/use-async";
import { AddressForm } from "@/components/address-form";
import { Modal } from "@/components/modal";
import { Alert, Button, RemoteImage, Spinner, TextareaField } from "@/components/ui";
import { redirectToVnpay } from "@/components/vnpay-button";

const PAYMENT_OPTIONS: { value: PaymentMethod; title: string; desc: string; badge: string; badgeCls: string }[] = [
  {
    value: "COD",
    title: "Thanh toán khi nhận hàng (COD)",
    desc: "Trả tiền mặt cho nhân viên giao hàng",
    badge: "COD",
    badgeCls: "bg-surface-muted text-foreground",
  },
  {
    value: "VNPAY",
    title: "Thanh toán online qua VNPay",
    desc: "Thẻ ATM nội địa, Visa/Master/JCB hoặc quét mã QR",
    badge: "VNPAY",
    badgeCls: "bg-[#005baa] text-white",
  },
];

export function CheckoutForm() {
  const { user } = useAuth();
  const { cart, loading, refresh, setCart } = useCart();
  const router = useRouter();
  const addresses = useAsync("checkout-addresses", () => addressApi.list());
  const [chosenId, setChosenId] = useState<number | null>(null);
  const [addingAddress, setAddingAddress] = useState(false);
  const [note, setNote] = useState("");
  const [payment, setPayment] = useState<PaymentMethod>("COD");
  const [coupon, setCoupon] = useState<CouponPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [placing, setPlacing] = useState(false);

  // Nothing to check out (and not mid-submit) → back to the cart.
  useEffect(() => {
    if (!loading && cart && !placing && (cart.items.length === 0 || cart.hasUnavailableItems)) router.replace("/cart");
  }, [loading, cart, placing, router]);

  const list = addresses.data ?? [];
  const selectedId = chosenId ?? list.find((a) => a.isDefault)?.id ?? list[0]?.id ?? null;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!selectedId) return setError("Vui lòng chọn hoặc thêm địa chỉ giao hàng.");
    if (note.length > 1000) return setError("Ghi chú tối đa 1000 ký tự.");

    setPlacing(true);
    setError(null);
    try {
      const order = await orderApi.place({
        addressId: selectedId,
        note: note.trim() || undefined,
        couponCode: coupon?.code,
        paymentMethod: payment,
      });
      // Backend empties the cart after placing the order.
      setCart({ items: [], totalQuantity: 0, subtotal: 0, hasUnavailableItems: false });
      if (!order.id) return router.replace("/orders");
      if (payment === "VNPAY") {
        try {
          await redirectToVnpay(order.id);
          return; // browser is leaving for VNPay
        } catch {
          // Order exists but no link yet — the order page offers "Thanh toán lại".
          return router.replace(`/orders/${order.id}?placed=1&payerr=1`);
        }
      }
      router.replace(`/orders/${order.id}?placed=1`);
    } catch (err) {
      // 409: stock or coupon changed — reload the cart so problem rows show.
      if (err instanceof ApiError && err.status === 409) refresh();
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
  const discount = coupon?.discountAmount ?? 0;

  return (
    <>
      <h1 className="mb-5 text-2xl font-bold tracking-tight">Thanh toán</h1>
      <form onSubmit={onSubmit} noValidate className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          {error && <Alert>{error}</Alert>}

          <section className="space-y-4 rounded-2xl border border-border bg-surface p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold">Địa chỉ giao hàng</h2>
              {list.length > 0 && list.length < MAX_ADDRESSES && (
                <button type="button" onClick={() => setAddingAddress(true)} className="text-sm font-semibold text-primary hover:underline">
                  + Thêm địa chỉ
                </button>
              )}
            </div>
            {addresses.loading && !addresses.data ? (
              <Spinner className="h-5 w-5 text-muted" />
            ) : addresses.error ? (
              <Alert>{addresses.error}</Alert>
            ) : list.length === 0 ? (
              <>
                <p className="text-sm text-muted">Bạn chưa có địa chỉ nào. Thêm địa chỉ để giao hàng (được lưu vào sổ địa chỉ).</p>
                <AddressForm
                  defaults={{ receiverName: user?.fullName ?? "", phone: user?.phone ?? "" }}
                  onSaved={(a) => {
                    setChosenId(a.id);
                    addresses.reload();
                  }}
                />
              </>
            ) : (
              <div className="space-y-2" role="radiogroup" aria-label="Địa chỉ giao hàng">
                {list.map((a) => (
                  <label
                    key={a.id}
                    className={`flex cursor-pointer gap-3 rounded-xl border-2 p-4 transition ${
                      selectedId === a.id ? "border-primary bg-primary/5" : "border-border hover:border-primary/40"
                    }`}
                  >
                    <input
                      type="radio"
                      name="address"
                      className="mt-1 accent-primary"
                      checked={selectedId === a.id}
                      onChange={() => setChosenId(a.id)}
                    />
                    <div className="min-w-0 text-sm">
                      <p className="font-semibold">
                        {a.receiverName} <span className="font-normal text-muted">· {a.phone}</span>
                        {a.isDefault && (
                          <span className="ml-2 rounded bg-primary/10 px-1.5 py-0.5 text-[11px] font-semibold text-primary">Mặc định</span>
                        )}
                      </p>
                      <p className="mt-0.5 text-muted">{a.fullAddress}</p>
                    </div>
                  </label>
                ))}
                <Link href="/account/addresses" className="inline-block text-xs font-medium text-muted hover:text-primary">
                  Quản lý sổ địa chỉ →
                </Link>
              </div>
            )}
            <TextareaField
              label="Ghi chú cho đơn hàng"
              name="note"
              rows={2}
              placeholder="vd: Giao giờ hành chính, gọi trước khi giao"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </section>

          <section className="space-y-3 rounded-2xl border border-border bg-surface p-5">
            <h2 className="font-semibold">Phương thức thanh toán</h2>
            <div className="space-y-2" role="radiogroup" aria-label="Phương thức thanh toán">
              {PAYMENT_OPTIONS.map((opt) => (
                <label
                  key={opt.value}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 p-4 transition ${
                    payment === opt.value ? "border-primary bg-primary/5" : "border-border hover:border-primary/40"
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    className="accent-primary"
                    checked={payment === opt.value}
                    onChange={() => setPayment(opt.value)}
                  />
                  <span className={`grid h-10 w-14 shrink-0 place-items-center rounded-lg text-xs font-extrabold ${opt.badgeCls}`}>
                    {opt.badge}
                  </span>
                  <div className="min-w-0">
                    <p className="font-semibold">{opt.title}</p>
                    <p className="text-sm text-muted">{opt.desc}</p>
                  </div>
                </label>
              ))}
            </div>
            {payment === "VNPAY" && (
              <p className="rounded-lg bg-surface-muted px-3 py-2 text-xs text-muted">
                Sau khi đặt hàng bạn sẽ được chuyển sang cổng VNPay. Đơn chưa thanh toán sau {VNPAY_PAY_WINDOW_MIN} phút sẽ tự huỷ.
              </p>
            )}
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

          <CouponBox applied={coupon} onApplied={setCoupon} />

          <dl className="space-y-2 border-t border-border pt-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted">Tạm tính</dt>
              <dd className="tabular-nums">{formatPrice(cart.subtotal)}</dd>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-success">
                <dt>Giảm giá ({coupon!.code})</dt>
                <dd className="tabular-nums">−{formatPrice(discount)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-muted">Phí vận chuyển</dt>
              <dd className="tabular-nums">{shipping ? formatPrice(shipping) : "Miễn phí"}</dd>
            </div>
            <div className="flex items-baseline justify-between border-t border-border pt-3">
              <dt className="font-semibold">Tổng cộng</dt>
              <dd className="text-xl font-extrabold text-primary tabular-nums">{formatPrice(cart.subtotal - discount + shipping)}</dd>
            </div>
          </dl>
          <Button type="submit" loading={placing} disabled={!selectedId} className="h-12 w-full text-base">
            {payment === "VNPAY" ? "Đặt hàng & thanh toán" : "Đặt hàng"}
          </Button>
          <p className="text-center text-xs text-muted">Tổng tiền cuối cùng được xác nhận khi đặt hàng.</p>
        </aside>
      </form>

      <Modal open={addingAddress} title="Thêm địa chỉ" onClose={() => setAddingAddress(false)}>
        {addingAddress && (
          <AddressForm
            onSaved={(a) => {
              setAddingAddress(false);
              setChosenId(a.id);
              addresses.reload();
            }}
          />
        )}
      </Modal>
    </>
  );
}

function CouponBox({
  applied,
  onApplied,
}: {
  applied: CouponPreview | null;
  onApplied: (c: CouponPreview | null) => void;
}) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  async function apply() {
    const c = code.trim();
    if (!c) return;
    setChecking(true);
    setError(null);
    try {
      onApplied(await couponApi.preview(c));
      setCode("");
    } catch (err) {
      setError(err instanceof ApiError && err.status === 404 ? "Mã giảm giá không tồn tại." : (err as Error).message);
    } finally {
      setChecking(false);
    }
  }

  if (applied) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-sm">
        <span>
          Mã <b>{applied.code}</b> · giảm <b className="tabular-nums">{formatPrice(applied.discountAmount)}</b>
        </span>
        <button type="button" onClick={() => onApplied(null)} className="text-xs font-semibold text-muted hover:text-danger">
          Bỏ
        </button>
      </div>
    );
  }
  return (
    <div>
      <div className="flex gap-2">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), apply())}
          placeholder="Mã giảm giá"
          aria-label="Mã giảm giá"
          maxLength={50}
          className="h-10 min-w-0 flex-1 rounded-lg border border-border bg-surface px-3 text-sm uppercase outline-none focus:border-primary"
        />
        <Button type="button" variant="outline" onClick={apply} loading={checking} className="!h-10 text-sm">
          Áp dụng
        </Button>
      </div>
      {error && <p className="mt-1.5 text-sm text-danger">{error}</p>}
    </div>
  );
}
