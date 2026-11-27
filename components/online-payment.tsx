"use client";

import { useState } from "react";
import { ApiError } from "@/lib/api";
import { GATEWAY_NAME, paymentApi } from "@/lib/shop";
import type { OnlineMethod } from "@/lib/shop";
import { Button } from "./ui";

/** Map payment-link errors to a customer-facing message. */
export function paymentErrorMessage(method: OnlineMethod, err: unknown): string {
  const name = GATEWAY_NAME[method];
  if (err instanceof ApiError) {
    if (err.status === 503) return `Cổng thanh toán ${name} hiện chưa sẵn sàng. Vui lòng thử lại sau.`;
    if (err.status === 502) return `Không tạo được thanh toán ${name}, vui lòng thử lại sau.`;
    if (err.status === 409) return err.message || "Đơn hàng không còn ở trạng thái chờ thanh toán.";
  }
  return (err as Error).message;
}

/** Fetch the gateway link for the order and send the browser there. */
export async function redirectToGateway(method: OnlineMethod, orderId: number) {
  const { paymentUrl } = await paymentApi.link(method, orderId);
  window.location.href = paymentUrl;
}

/** Small brand chip for a payment method. */
export function GatewayBadge({ method, className = "" }: { method: OnlineMethod | "COD"; className?: string }) {
  const styles: Record<OnlineMethod | "COD", string> = {
    COD: "bg-surface-muted text-foreground",
    VNPAY: "bg-[#005baa] text-white",
    MOMO: "bg-[#a50064] text-white",
  };
  return (
    <span className={`grid h-10 w-14 shrink-0 place-items-center rounded-lg text-xs font-extrabold ${styles[method]} ${className}`}>
      {method === "MOMO" ? "MoMo" : method}
    </span>
  );
}

export function PayButton({
  method,
  orderId,
  label,
  className = "",
}: {
  method: OnlineMethod;
  orderId: number;
  label?: string;
  className?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pay() {
    setBusy(true);
    setError(null);
    try {
      await redirectToGateway(method, orderId);
      // Keep the spinner while the browser navigates away.
    } catch (err) {
      setError(paymentErrorMessage(method, err));
      setBusy(false);
    }
  }

  return (
    <div>
      <Button onClick={pay} loading={busy} className={className}>
        {label ?? `Thanh toán qua ${GATEWAY_NAME[method]}`}
      </Button>
      {error && <p className="mt-1.5 max-w-xs text-sm text-danger">{error}</p>}
    </div>
  );
}
