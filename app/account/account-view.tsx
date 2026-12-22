"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth-context";
import { roleNames } from "@/lib/types";
import { Avatar } from "@/components/header";
import { Button, Spinner } from "@/components/ui";
import { ResendVerificationButton } from "@/components/email-verify-banner";

export function AccountView() {
  const { user, status, logout } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (status === "guest") router.replace("/login?next=/account");
  }, [status, router]);

  if (!user) {
    return (
      <div className="grid min-h-[50vh] place-items-center text-muted">
        <Spinner className="h-6 w-6" />
      </div>
    );
  }

  const name = user.fullName || user.username;
  const roles = roleNames(user);
  const rows: [string, string | undefined | null][] = [
    ["Tên đăng nhập", user.username],
    ["Họ và tên", user.fullName],
    ["Email", user.email],
    ["Số điện thoại", user.phone],
    ["Trạng thái", user.status],
    ["Ngày tạo", user.createdAt ? new Date(user.createdAt).toLocaleDateString("vi-VN") : null],
  ];

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <div className="flex flex-wrap items-center gap-5 rounded-2xl border border-border bg-surface p-6">
        <Avatar name={name} size="h-16 w-16 text-2xl" />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl font-bold">{name}</h1>
          <p className="text-muted">@{user.username}</p>
          {roles.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {roles.map((r) => (
                <span key={r} className="rounded bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                  {r}
                </span>
              ))}
            </div>
          )}
        </div>
        <Button
          variant="outline"
          onClick={async () => {
            await logout();
            router.push("/");
          }}
        >
          Đăng xuất
        </Button>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        {[
          ["/orders", "Đơn hàng của tôi"],
          ["/account/addresses", "Sổ địa chỉ"],
          ["/returns", "Đổi trả & bảo hành"],
          ["/wishlist", "Sản phẩm yêu thích"],
          ["/stock-alerts", "Chờ hàng về"],
        ].map(([href, label]) => (
          <Link
            key={href}
            href={href}
            className="flex items-center justify-between rounded-2xl border border-border bg-surface px-5 py-4 font-semibold transition hover:border-primary/40"
          >
            {label} <span className="text-primary">→</span>
          </Link>
        ))}
      </div>

      <div className="mt-6 rounded-2xl border border-border bg-surface">
        <div className="flex items-center justify-between gap-3 border-b border-border px-6 py-4">
          <h2 className="font-semibold">Thông tin tài khoản</h2>
          <Link href="/account/settings" className="text-sm font-semibold text-primary hover:underline">
            Chỉnh sửa
          </Link>
        </div>
        <dl className="divide-y divide-border">
          {rows.map(([label, value]) => (
            <div key={label} className="grid grid-cols-3 gap-4 px-6 py-3.5 text-sm">
              <dt className="text-muted">{label}</dt>
              <dd className="col-span-2 break-words font-medium">
                {value || "—"}
                {label === "Email" && user.emailVerified === true && (
                  <span className="ml-2 rounded bg-success/15 px-1.5 py-0.5 text-[11px] font-semibold text-success">Đã xác minh</span>
                )}
                {label === "Email" && user.emailVerified === false && (
                  <span className="mt-1 block text-xs font-normal">
                    <span className="mr-2 rounded bg-amber-500/15 px-1.5 py-0.5 font-semibold text-amber-600 dark:text-amber-400">
                      Chưa xác minh
                    </span>
                    <ResendVerificationButton compact />
                  </span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
