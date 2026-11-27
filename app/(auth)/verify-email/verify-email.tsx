"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { authFlowApi } from "@/lib/auth-flows";
import { Spinner } from "@/components/ui";
import { ResendVerificationButton } from "@/components/email-verify-banner";

type State = "verifying" | "ok" | "expired";

export function VerifyEmail() {
  const token = useSearchParams().get("token") ?? "";
  const { status, user, reloadUser } = useAuth();
  const [state, setState] = useState<State>("verifying");

  useEffect(() => {
    let cancelled = false;
    // Idempotent on the server, so StrictMode's double effect is harmless.
    const call = token ? authFlowApi.verifyEmail(token) : Promise.reject(new Error("missing token"));
    call
      .then(() => {
        if (cancelled) return;
        setState("ok");
        reloadUser(); // hide the "verify your email" banner if signed in
      })
      .catch(() => !cancelled && setState("expired"));
    return () => {
      cancelled = true;
    };
  }, [token, reloadUser]);

  if (state === "verifying") {
    return (
      <div className="py-10 text-center">
        <Spinner className="mx-auto h-8 w-8 text-primary" />
        <p className="mt-4 font-semibold">Đang xác minh email…</p>
      </div>
    );
  }

  if (state === "ok") {
    return (
      <div>
        <span className="mb-4 grid h-12 w-12 place-items-center rounded-full bg-success text-2xl text-white" aria-hidden>
          ✓
        </span>
        <h1 className="text-2xl font-bold tracking-tight">Email đã được xác minh</h1>
        <p className="mt-2 text-muted">Cảm ơn bạn! Tài khoản của bạn đã được xác minh email.</p>
        <Link
          href={status === "authenticated" ? "/" : "/login"}
          className="mt-6 inline-flex h-11 items-center rounded-lg bg-primary px-5 font-semibold text-primary-foreground hover:bg-primary-hover"
        >
          {status === "authenticated" ? "Tiếp tục mua sắm" : "Đăng nhập"}
        </Link>
      </div>
    );
  }

  return (
    <div>
      <span className="mb-4 grid h-12 w-12 place-items-center rounded-full bg-danger/10 text-2xl font-bold text-danger" aria-hidden>
        !
      </span>
      <h1 className="text-2xl font-bold tracking-tight">Link xác minh không hợp lệ</h1>
      <p className="mt-2 text-muted">
        Link sai, đã hết hạn (hiệu lực 24 giờ) hoặc đã có link mới hơn được gửi tới email của bạn.
      </p>
      <div className="mt-6">
        {status === "authenticated" && user?.emailVerified === false ? (
          <ResendVerificationButton />
        ) : status === "authenticated" ? (
          <Link href="/" className="font-semibold text-primary hover:underline">
            ← Về trang chủ
          </Link>
        ) : (
          <p className="text-sm text-muted">
            <Link href="/login?next=/account" className="font-semibold text-primary hover:underline">
              Đăng nhập
            </Link>{" "}
            để nhận link xác minh mới.
          </p>
        )}
      </div>
    </div>
  );
}
