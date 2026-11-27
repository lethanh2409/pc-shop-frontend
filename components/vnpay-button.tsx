"use client";

import { useState } from "react";
import { ApiError } from "@/lib/api";
import { paymentApi } from "@/lib/shop";
import { Button } from "./ui";

/** Map payment-link errors to a customer-facing message. */
export function vnpayErrorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 503) return "Cổng thanh toán VNPay hiện chưa sẵn sàng. Vui lòng thử lại sau.";
    if (err.status === 409) return err.message || "Đơn hàng không còn ở trạng thái chờ thanh toán.";
  }
  return (err as Error).message;
}

/** Fetch the VNPay link for the order and send the browser there. */
export async function redirectToVnpay(orderId: number) {
  const { paymentUrl } = await paymentApi.vnpayLink(orderId);
  window.location.href = paymentUrl;
}

export function VnpayButton({
  orderId,
  label = "Thanh toán qua VNPay",
  className = "",
  onError,
}: {
  orderId: number;
  label?: string;
  className?: string;
  onError?: (message: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pay() {
    setBusy(true);
    setError(null);
    try {
      await redirectToVnpay(orderId);
      // Keep the spinner while the browser navigates away.
    } catch (err) {
      const msg = vnpayErrorMessage(err);
      if (onError) onError(msg);
      else setError(msg);
      setBusy(false);
    }
  }

  return (
    <div>
      <Button onClick={pay} loading={busy} className={className}>
        {label}
      </Button>
      {error && <p className="mt-1.5 text-sm text-danger">{error}</p>}
    </div>
  );
}
