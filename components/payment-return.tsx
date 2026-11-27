"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { formatPrice } from "@/lib/catalog";
import { GATEWAY_NAME, GATEWAY_RESPONSE, paymentApi } from "@/lib/shop";
import type { OnlineMethod, PaymentResult } from "@/lib/shop";
import { PayButton } from "./online-payment";
import { Spinner } from "./ui";

/** How to read each gateway's return query (amount + required signature params). */
const GATEWAY_QUERY: Record<OnlineMethod, { required: string[]; amount: (p: URLSearchParams) => number | null }> = {
  VNPAY: {
    required: ["vnp_TxnRef", "vnp_SecureHash"],
    amount: (p) => {
      const v = Number(p.get("vnp_Amount"));
      return Number.isFinite(v) && v > 0 ? v / 100 : null; // VNPay sends amount × 100
    },
  },
  MOMO: {
    required: ["orderId", "signature"],
    amount: (p) => {
      const v = Number(p.get("amount"));
      return Number.isFinite(v) && v > 0 ? v : null;
    },
  },
};

type State =
  | { kind: "loading" }
  | { kind: "done"; result: PaymentResult; amount: number | null }
  | { kind: "error"; message: string };

const linkCls =
  "inline-flex h-11 items-center justify-center rounded-lg border border-border bg-surface px-5 font-semibold hover:bg-surface-muted";

export function PaymentReturn({ method }: { method: OnlineMethod }) {
  const { status } = useAuth();
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    // Send the gateway's query string exactly as received — re-encoding it would break the signature.
    const search = window.location.search;
    const params = new URLSearchParams(search);
    const q = GATEWAY_QUERY[method];
    const amount = q.amount(params);
    let cancelled = false;
    const call = q.required.every((k) => params.get(k))
      ? paymentApi.verifyReturn(method, search)
      : Promise.reject(new Error(`Thiếu thông tin giao dịch từ ${GATEWAY_NAME[method]}.`));
    call
      .then((result) => !cancelled && setState({ kind: "done", result, amount }))
      .catch((err) => {
        if (cancelled) return;
        setState({
          kind: "error",
          message:
            err instanceof ApiError && err.status === 400
              ? "Không xác thực được kết quả giao dịch (chữ ký không hợp lệ)."
              : (err as Error).message,
        });
      });
    return () => {
      cancelled = true;
    };
  }, [method]);

  if (state.kind === "loading") {
    return (
      <Card>
        <Spinner className="mx-auto h-8 w-8 text-primary" />
        <p className="mt-4 font-semibold">Đang xác nhận kết quả thanh toán…</p>
        <p className="text-sm text-muted">Vui lòng không đóng trang này.</p>
      </Card>
    );
  }

  if (state.kind === "error") {
    return (
      <Card>
        <Icon tone="danger">!</Icon>
        <h1 className="text-xl font-bold">Không xác nhận được thanh toán</h1>
        <p className="mt-2 text-sm text-muted">{state.message}</p>
        <p className="mt-1 text-sm text-muted">Nếu tài khoản đã bị trừ tiền, trạng thái đơn sẽ được cập nhật sau ít phút.</p>
        <div className="mt-6 flex justify-center gap-2">
          <Link href="/orders" className={linkCls}>
            Đơn hàng của tôi
          </Link>
        </div>
      </Card>
    );
  }

  const { result, amount } = state;
  const orderHref = `/orders/${result.orderId}`;

  if (result.paid) {
    return (
      <Card>
        <Icon tone="success">✓</Icon>
        <h1 className="text-xl font-bold">Thanh toán thành công!</h1>
        <p className="mt-2 text-sm text-muted">
          Đơn hàng <b className="text-foreground">#{result.orderId}</b> đã được thanh toán
          {amount ? (
            <>
              {" "}
              <b className="text-foreground tabular-nums">{formatPrice(amount)}</b>
            </>
          ) : null}
          . Chúng tôi sẽ xác nhận và giao hàng sớm nhất.
        </p>
        {result.txnRef && <p className="mt-1 text-xs text-muted">Mã giao dịch: {result.txnRef}</p>}
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link
            href={orderHref}
            className="inline-flex h-11 items-center justify-center rounded-lg bg-primary px-5 font-semibold text-primary-foreground hover:bg-primary-hover"
          >
            Xem đơn hàng
          </Link>
          <Link href="/products" className={linkCls}>
            Tiếp tục mua sắm
          </Link>
        </div>
      </Card>
    );
  }

  const reason = (result.responseCode && GATEWAY_RESPONSE[method][result.responseCode]) || "Giao dịch chưa hoàn tất.";
  return (
    <Card>
      <Icon tone="danger">✕</Icon>
      <h1 className="text-xl font-bold">Thanh toán chưa thành công</h1>
      <p className="mt-2 text-sm text-muted">{reason}</p>
      <p className="mt-1 text-sm text-muted">
        Đơn hàng <b className="text-foreground">#{result.orderId}</b> vẫn được giữ, bạn có thể thanh toán lại.
      </p>
      <div className="mt-6 flex flex-wrap items-start justify-center gap-2">
        {status === "authenticated" && <PayButton method={method} orderId={result.orderId} label="Thanh toán lại" />}
        <Link href={orderHref} className={linkCls}>
          Xem đơn hàng
        </Link>
      </div>
    </Card>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return <div className="rounded-2xl border border-border bg-surface p-8 text-center shadow-sm">{children}</div>;
}

function Icon({ tone, children }: { tone: "success" | "danger"; children: React.ReactNode }) {
  return (
    <span
      className={`mx-auto mb-4 grid h-16 w-16 place-items-center rounded-full text-3xl font-bold text-white ${
        tone === "success" ? "bg-success" : "bg-danger"
      }`}
    >
      {children}
    </span>
  );
}
