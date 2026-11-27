"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { RegisterRequest } from "@/lib/types";
import { Alert, Button, Field } from "@/components/ui";

type Form = RegisterRequest & { confirmPassword: string };

// Mirrors the backend's RegisterRequest validation so most errors show before submitting.
function validate(f: Form): Record<string, string> {
  const e: Record<string, string> = {};
  if (!/^[a-zA-Z0-9._]{3,50}$/.test(f.username))
    e.username = "3–50 ký tự, chỉ gồm chữ, số, dấu chấm hoặc gạch dưới";
  if (!f.email.trim()) e.email = "Vui lòng nhập email";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email) || f.email.length > 100) e.email = "Email không hợp lệ";
  if (f.password.length < 8 || f.password.length > 72) e.password = "Mật khẩu phải từ 8 đến 72 ký tự";
  if (f.confirmPassword !== f.password) e.confirmPassword = "Mật khẩu nhập lại không khớp";
  if ((f.fullName ?? "").length > 100) e.fullName = "Tối đa 100 ký tự";
  if (f.phone && !/^\+?\d{9,14}$/.test(f.phone)) e.phone = "Số điện thoại gồm 9–14 chữ số (có thể bắt đầu bằng +)";
  return e;
}

export function RegisterForm() {
  const { register, login, status } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState<Form>({
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
    fullName: "",
    phone: "",
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (status === "authenticated" && !submitting) router.replace("/");
  }, [status, submitting, router]);

  const set = (key: keyof Form) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    if (fieldErrors[key])
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
  };

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const trimmed: Form = {
      ...form,
      username: form.username.trim(),
      email: form.email.trim(),
      fullName: form.fullName?.trim(),
      phone: form.phone?.trim(),
    };
    const errs = validate(trimmed);
    setFieldErrors(errs);
    if (Object.keys(errs).length) return;

    const req: RegisterRequest = {
      username: trimmed.username,
      email: trimmed.email,
      password: trimmed.password,
      ...(trimmed.fullName ? { fullName: trimmed.fullName } : {}),
      ...(trimmed.phone ? { phone: trimmed.phone } : {}),
    };

    setSubmitting(true);
    try {
      await register(req);
    } catch (err) {
      if (err instanceof ApiError) {
        setFieldErrors(err.fieldErrors);
        setError(err.status === 400 ? "Vui lòng kiểm tra lại thông tin." : err.message);
      } else {
        setError("Đã có lỗi xảy ra. Vui lòng thử lại.");
      }
      setSubmitting(false);
      return;
    }

    // Account created: sign in right away so the user lands logged in.
    try {
      await login({ username: req.username, password: req.password });
      router.replace("/");
    } catch {
      router.replace("/login");
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight">Tạo tài khoản</h1>
      <p className="mt-1 text-muted">
        Đã có tài khoản?{" "}
        <Link href="/login" className="font-semibold text-primary hover:underline">
          Đăng nhập
        </Link>
      </p>

      <form onSubmit={onSubmit} noValidate className="mt-8 space-y-4">
        {error && <Alert>{error}</Alert>}
        <Field
          label="Tên đăng nhập"
          name="username"
          required
          autoComplete="username"
          placeholder="vd: nguyenvana"
          value={form.username}
          onChange={set("username")}
          error={fieldErrors.username}
          hint="3–50 ký tự: chữ, số, dấu chấm hoặc gạch dưới"
          autoFocus
        />
        <Field
          label="Email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="ban@example.com"
          value={form.email}
          onChange={set("email")}
          error={fieldErrors.email}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Họ và tên"
            name="fullName"
            autoComplete="name"
            placeholder="Nguyễn Văn A"
            value={form.fullName}
            onChange={set("fullName")}
            error={fieldErrors.fullName}
          />
          <Field
            label="Số điện thoại"
            name="phone"
            type="tel"
            autoComplete="tel"
            placeholder="0901234567"
            value={form.phone}
            onChange={set("phone")}
            error={fieldErrors.phone}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Mật khẩu"
            name="password"
            type="password"
            required
            autoComplete="new-password"
            placeholder="Tối thiểu 8 ký tự"
            value={form.password}
            onChange={set("password")}
            error={fieldErrors.password}
          />
          <Field
            label="Nhập lại mật khẩu"
            name="confirmPassword"
            type="password"
            required
            autoComplete="new-password"
            value={form.confirmPassword}
            onChange={set("confirmPassword")}
            error={fieldErrors.confirmPassword}
          />
        </div>
        <Button type="submit" loading={submitting} className="w-full">
          Đăng ký
        </Button>
        <p className="text-center text-xs text-muted">
          Bằng việc đăng ký, bạn đồng ý với Điều khoản sử dụng và Chính sách bảo mật của PC Shop.
        </p>
      </form>
    </div>
  );
}
