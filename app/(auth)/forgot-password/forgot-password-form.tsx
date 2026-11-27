"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { ApiError } from "@/lib/api";
import { authFlowApi, RESEND_COOLDOWN_S } from "@/lib/auth-flows";
import { Alert, Button, Field } from "@/components/ui";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function send(e?: FormEvent) {
    e?.preventDefault();
    const v = email.trim();
    if (!v) return setFieldError("Vui lòng nhập email");
    if (!EMAIL_RE.test(v) || v.length > 100) return setFieldError("Email không hợp lệ");
    setFieldError(undefined);
    setError(null);
    setSending(true);
    try {
      await authFlowApi.forgotPassword(v);
      setSentTo(v);
      setCooldown(RESEND_COOLDOWN_S);
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors.email) setFieldError(err.fieldErrors.email);
      else setError((err as Error).message);
    } finally {
      setSending(false);
    }
  }

  if (sentTo) {
    return (
      <div>
        <span className="mb-4 grid h-12 w-12 place-items-center rounded-full bg-primary/10 text-2xl" aria-hidden>
          ✉
        </span>
        <h1 className="text-2xl font-bold tracking-tight">Kiểm tra hộp thư</h1>
        <p className="mt-2 text-muted">
          Nếu <b className="text-foreground">{sentTo}</b> đã đăng ký tài khoản, bạn sẽ nhận được email chứa link đặt lại mật khẩu.
          Link có hiệu lực trong <b className="text-foreground">30 phút</b> và chỉ dùng được một lần.
        </p>
        <p className="mt-3 text-sm text-muted">Không thấy email? Hãy kiểm tra thư mục Spam/Quảng cáo.</p>
        {error && <div className="mt-4"><Alert>{error}</Alert></div>}
        <div className="mt-6 flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => send()} loading={sending} disabled={cooldown > 0}>
            {cooldown > 0 ? `Gửi lại sau ${cooldown}s` : "Gửi lại email"}
          </Button>
          <button
            type="button"
            onClick={() => setSentTo(null)}
            className="h-11 px-3 text-sm font-semibold text-muted hover:text-foreground"
          >
            Dùng email khác
          </button>
        </div>
        <Link href="/login" className="mt-6 inline-block text-sm font-semibold text-primary hover:underline">
          ← Quay lại đăng nhập
        </Link>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight">Quên mật khẩu</h1>
      <p className="mt-1 text-muted">Nhập email đã đăng ký, chúng tôi sẽ gửi link để bạn đặt mật khẩu mới.</p>
      <form onSubmit={send} noValidate className="mt-8 space-y-5">
        {error && <Alert>{error}</Alert>}
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="ban@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={fieldError}
          autoFocus
        />
        <Button type="submit" loading={sending} className="w-full">
          Gửi link đặt lại mật khẩu
        </Button>
      </form>
      <p className="mt-6 text-sm text-muted">
        Nhớ ra mật khẩu?{" "}
        <Link href="/login" className="font-semibold text-primary hover:underline">
          Đăng nhập
        </Link>
      </p>
    </div>
  );
}
