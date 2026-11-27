"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { Alert, Button, Field } from "@/components/ui";

/** Only allow same-site relative paths, to avoid open redirects. */
export function safeNext(): string {
  const next = new URLSearchParams(window.location.search).get("next");
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
}

export function LoginForm() {
  const { login, status } = useAuth();
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [justReset, setJustReset] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read the query after hydration (page is static)
    setJustReset(new URLSearchParams(window.location.search).get("reset") === "1");
  }, []);

  // Already signed in → leave the login page.
  useEffect(() => {
    if (status === "authenticated" && !submitting) router.replace(safeNext());
  }, [status, submitting, router]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const errs: Record<string, string> = {};
    if (!username.trim()) errs.username = "Vui lòng nhập tên đăng nhập";
    if (!password) errs.password = "Vui lòng nhập mật khẩu";
    setFieldErrors(errs);
    if (Object.keys(errs).length) return;

    setSubmitting(true);
    try {
      await login({ username: username.trim(), password });
      router.replace(safeNext());
    } catch (err) {
      if (err instanceof ApiError) {
        setFieldErrors(err.fieldErrors);
        setError(err.status === 401 ? "Tên đăng nhập hoặc mật khẩu không đúng." : err.message);
      } else {
        setError("Đã có lỗi xảy ra. Vui lòng thử lại.");
      }
      setSubmitting(false);
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight">Đăng nhập</h1>
      <p className="mt-1 text-muted">
        Chưa có tài khoản?{" "}
        <Link href="/register" className="font-semibold text-primary hover:underline">
          Đăng ký ngay
        </Link>
      </p>

      <form onSubmit={onSubmit} noValidate className="mt-8 space-y-5">
        {justReset && !error && <Alert kind="success">Đã đổi mật khẩu. Vui lòng đăng nhập bằng mật khẩu mới.</Alert>}
        {error && <Alert>{error}</Alert>}
        <Field
          label="Tên đăng nhập"
          name="username"
          autoComplete="username"
          placeholder="vd: nguyenvana"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          error={fieldErrors.username}
          autoFocus
        />
        <div className="relative">
          <Field
            label="Mật khẩu"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={fieldErrors.password}
            className="w-full pr-16"
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            className="absolute right-3 top-[34px] text-xs font-semibold text-muted hover:text-foreground"
          >
            {showPassword ? "Ẩn" : "Hiện"}
          </button>
          <Link href="/forgot-password" className="absolute right-0 top-0 text-sm font-medium text-primary hover:underline">
            Quên mật khẩu?
          </Link>
        </div>
        <Button type="submit" loading={submitting} className="w-full">
          Đăng nhập
        </Button>
      </form>
    </div>
  );
}
