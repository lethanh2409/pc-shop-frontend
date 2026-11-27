"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import type { FormEvent } from "react";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { authFlowApi, PASSWORD_MAX, PASSWORD_MIN, validatePassword } from "@/lib/auth-flows";
import { Alert, Button, Field } from "@/components/ui";

export function ResetPasswordForm() {
  const token = useSearchParams().get("token") ?? "";
  const router = useRouter();
  const { status, logout } = useAuth();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);
  const [saving, setSaving] = useState(false);

  if (!token || expired) {
    return (
      <div>
        <span className="mb-4 grid h-12 w-12 place-items-center rounded-full bg-danger/10 text-2xl font-bold text-danger" aria-hidden>
          !
        </span>
        <h1 className="text-2xl font-bold tracking-tight">Link không hợp lệ</h1>
        <p className="mt-2 text-muted">
          Link đặt lại mật khẩu không đúng, đã được dùng hoặc đã hết hạn (hiệu lực 30 phút). Vui lòng yêu cầu link mới.
        </p>
        <Link
          href="/forgot-password"
          className="mt-6 inline-flex h-11 items-center rounded-lg bg-primary px-5 font-semibold text-primary-foreground hover:bg-primary-hover"
        >
          Gửi link mới
        </Link>
      </div>
    );
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    const pwErr = validatePassword(password);
    if (pwErr) errs.newPassword = pwErr;
    if (!errs.newPassword && confirm !== password) errs.confirm = "Mật khẩu nhập lại không khớp";
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setSaving(true);
    setError(null);
    try {
      await authFlowApi.resetPassword(token, password);
      // Every session was revoked server-side — drop the local one too.
      if (status === "authenticated") await logout();
      router.replace("/login?reset=1");
    } catch (err) {
      setSaving(false);
      if (err instanceof ApiError && err.status === 400 && !err.fieldErrors.newPassword) return setExpired(true);
      if (err instanceof ApiError) setErrors(err.fieldErrors);
      setError((err as Error).message);
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight">Đặt mật khẩu mới</h1>
      <p className="mt-1 text-muted">Sau khi đổi, bạn sẽ được đăng xuất khỏi mọi thiết bị và cần đăng nhập lại.</p>
      <form onSubmit={submit} noValidate className="mt-8 space-y-5">
        {error && <Alert>{error}</Alert>}
        <div className="relative">
          <Field
            label="Mật khẩu mới"
            name="newPassword"
            type={show ? "text" : "password"}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={errors.newPassword}
            hint={`${PASSWORD_MIN}–${PASSWORD_MAX} ký tự`}
            className="w-full pr-16"
            autoFocus
          />
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            className="absolute right-3 top-[34px] text-xs font-semibold text-muted hover:text-foreground"
          >
            {show ? "Ẩn" : "Hiện"}
          </button>
        </div>
        <Field
          label="Nhập lại mật khẩu mới"
          name="confirm"
          type={show ? "text" : "password"}
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          error={errors.confirm}
        />
        <Button type="submit" loading={saving} className="w-full">
          Đổi mật khẩu
        </Button>
      </form>
    </div>
  );
}
