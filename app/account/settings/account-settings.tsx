"use client";

import Link from "next/link";
import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { PASSWORD_MAX, PASSWORD_MIN, validatePassword } from "@/lib/auth-flows";
import { PHONE_RE, profileApi } from "@/lib/profile";
import type { User } from "@/lib/types";
import { Alert, Button, Field } from "@/components/ui";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AccountSettings() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <>
      <Link href="/account" className="text-sm text-muted hover:text-primary">
        ← Tài khoản của tôi
      </Link>
      <h1 className="mb-6 mt-1 text-2xl font-bold tracking-tight">Cài đặt tài khoản</h1>
      <div className="space-y-6">
        <ProfileForm user={user} />
        <EmailForm user={user} />
        <PasswordForm />
      </div>
    </>
  );
}

function Card({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-surface p-6">
      <h2 className="font-semibold">{title}</h2>
      <p className="mb-5 text-sm text-muted">{subtitle}</p>
      {children}
    </section>
  );
}

function useFormState() {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function run(fn: () => Promise<string>) {
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      setSuccess(await fn());
      setErrors({});
    } catch (err) {
      if (err instanceof ApiError) setErrors(err.fieldErrors);
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }
  return { errors, setErrors, error, success, saving, run };
}

function ProfileForm({ user }: { user: User }) {
  const { reloadUser } = useAuth();
  const [fullName, setFullName] = useState(user.fullName ?? "");
  const [phone, setPhone] = useState(user.phone ?? "");
  const s = useFormState();

  const dirty = fullName.trim() !== (user.fullName ?? "") || phone.trim() !== (user.phone ?? "");

  function submit(e: FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    const name = fullName.trim();
    const ph = phone.trim().replace(/[\s.]/g, "");
    if (name.length > 100) errs.fullName = "Tối đa 100 ký tự";
    if (ph && !PHONE_RE.test(ph)) errs.phone = "9–14 chữ số, có thể bắt đầu bằng +";
    s.setErrors(errs);
    if (Object.keys(errs).length) return;
    s.run(async () => {
      // "" clears the field on the server; only send what changed.
      const body: { fullName?: string; phone?: string } = {};
      if (name !== (user.fullName ?? "")) body.fullName = name;
      if (ph !== (user.phone ?? "")) body.phone = ph;
      await profileApi.update(body);
      await reloadUser();
      return "Đã lưu hồ sơ.";
    });
  }

  return (
    <Card title="Hồ sơ" subtitle="Tên và số điện thoại được điền sẵn khi bạn thêm địa chỉ giao hàng.">
      <form onSubmit={submit} noValidate className="space-y-4">
        {s.error && <Alert>{s.error}</Alert>}
        {s.success && !dirty && <Alert kind="success">{s.success}</Alert>}
        <Field label="Tên đăng nhập" name="username" value={user.username} disabled hint="Không thể thay đổi" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Họ và tên"
            name="fullName"
            autoComplete="name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            error={s.errors.fullName}
            placeholder="Nguyễn Văn A"
          />
          <Field
            label="Số điện thoại"
            name="phone"
            type="tel"
            autoComplete="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            error={s.errors.phone}
            placeholder="0901234567"
            hint="Bỏ trống để xoá"
          />
        </div>
        <div className="flex justify-end">
          <Button type="submit" loading={s.saving} disabled={!dirty}>
            Lưu hồ sơ
          </Button>
        </div>
      </form>
    </Card>
  );
}

function EmailForm({ user }: { user: User }) {
  const { reloadUser } = useAuth();
  const [newEmail, setNewEmail] = useState("");
  const [password, setPassword] = useState("");
  const s = useFormState();

  function submit(e: FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    const email = newEmail.trim();
    if (!email) errs.newEmail = "Vui lòng nhập email mới";
    else if (!EMAIL_RE.test(email) || email.length > 100) errs.newEmail = "Email không hợp lệ";
    else if (email.toLowerCase() === (user.email ?? "").toLowerCase()) errs.newEmail = "Trùng với email hiện tại";
    if (!password) errs.currentPassword = "Nhập mật khẩu hiện tại để xác nhận";
    s.setErrors(errs);
    if (Object.keys(errs).length) return;
    s.run(async () => {
      await profileApi.changeEmail(email, password);
      setNewEmail("");
      setPassword("");
      await reloadUser();
      return `Đã đổi email thành ${email}. Vui lòng mở link xác minh chúng tôi vừa gửi tới email mới.`;
    });
  }

  return (
    <Card title="Email" subtitle="Dùng để nhận thông báo đơn hàng và đặt lại mật khẩu.">
      <p className="mb-4 text-sm">
        Email hiện tại: <b>{user.email ?? "—"}</b>
        {user.emailVerified === true && (
          <span className="ml-2 rounded bg-success/15 px-1.5 py-0.5 text-[11px] font-semibold text-success">Đã xác minh</span>
        )}
        {user.emailVerified === false && (
          <span className="ml-2 rounded bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
            Chưa xác minh
          </span>
        )}
      </p>
      <form onSubmit={submit} noValidate className="space-y-4">
        {s.error && <Alert>{s.error}</Alert>}
        {s.success && <Alert kind="success">{s.success}</Alert>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Email mới"
            name="newEmail"
            type="email"
            autoComplete="email"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            error={s.errors.newEmail}
          />
          <Field
            label="Mật khẩu hiện tại"
            name="currentPassword"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={s.errors.currentPassword}
          />
        </div>
        <div className="flex justify-end">
          <Button type="submit" loading={s.saving}>
            Đổi email
          </Button>
        </div>
      </form>
    </Card>
  );
}

function PasswordForm() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const s = useFormState();

  function submit(e: FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!current) errs.currentPassword = "Vui lòng nhập mật khẩu hiện tại";
    const pwErr = validatePassword(next);
    if (pwErr) errs.newPassword = pwErr;
    else if (next === current) errs.newPassword = "Mật khẩu mới phải khác mật khẩu hiện tại";
    else if (confirm !== next) errs.confirm = "Mật khẩu nhập lại không khớp";
    s.setErrors(errs);
    if (Object.keys(errs).length) return;
    s.run(async () => {
      await profileApi.changePassword(current, next);
      setCurrent("");
      setNext("");
      setConfirm("");
      return "Đã đổi mật khẩu. Các thiết bị khác đã bị đăng xuất.";
    });
  }

  const type = show ? "text" : "password";
  return (
    <Card title="Mật khẩu" subtitle="Đổi mật khẩu sẽ đăng xuất tài khoản khỏi mọi thiết bị khác.">
      <form onSubmit={submit} noValidate className="space-y-4">
        {s.error && <Alert>{s.error}</Alert>}
        {s.success && <Alert kind="success">{s.success}</Alert>}
        <Field
          label="Mật khẩu hiện tại"
          name="currentPassword"
          type={type}
          autoComplete="current-password"
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
          error={s.errors.currentPassword}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Mật khẩu mới"
            name="newPassword"
            type={type}
            autoComplete="new-password"
            value={next}
            onChange={(e) => setNext(e.target.value)}
            error={s.errors.newPassword}
            hint={`${PASSWORD_MIN}–${PASSWORD_MAX} ký tự`}
          />
          <Field
            label="Nhập lại mật khẩu mới"
            name="confirm"
            type={type}
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            error={s.errors.confirm}
          />
        </div>
        <div className="flex items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-sm text-muted">
            <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} className="accent-primary" />
            Hiện mật khẩu
          </label>
          <Button type="submit" loading={s.saving}>
            Đổi mật khẩu
          </Button>
        </div>
      </form>
    </Card>
  );
}
