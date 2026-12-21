"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect } from "react";
import type { ReactNode } from "react";
import { ADMIN_COUNTS_EVENT, adminCounts } from "@/lib/admin-ops";
import { useAuth } from "@/lib/auth-context";
import { isAdmin } from "@/lib/types";
import { useAsync } from "@/lib/use-async";
import { Spinner } from "@/components/ui";

const NAV = [
  { href: "/admin", label: "Tổng quan", icon: "M3 12l9-9 9 9M5 10v10h14V10" },
  { href: "/admin/orders", label: "Đơn hàng", icon: "M9 5h10M9 12h10M9 19h10M4 5h.01M4 12h.01M4 19h.01" },
  { href: "/admin/returns", label: "Đổi trả", icon: "M3 12a9 9 0 1 0 3-6.7M3 4v5h5" },
  { href: "/admin/refunds", label: "Hoàn tiền", icon: "M2 6h20v12H2zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M6 12h.01M18 12h.01" },
  { href: "/admin/users", label: "Người dùng", icon: "M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6M22 19v-1a4 4 0 0 0-3-3.9M16 4.1a3 3 0 0 1 0 5.8" },
  { href: "/admin/products", label: "Sản phẩm", icon: "M4 7l8-4 8 4-8 4zM4 7v10l8 4 8-4V7M12 11v10" },
  { href: "/admin/inventory", label: "Kho hàng", icon: "M3 9l9-6 9 6v11H3zM9 20v-6h6v6" },
  { href: "/admin/categories", label: "Danh mục", icon: "M4 6h16M4 12h16M4 18h10" },
  { href: "/admin/brands", label: "Thương hiệu", icon: "M20 12l-8 8-9-9V3h8z M7.5 7.5h.01" },
  { href: "/admin/flash-sales", label: "Flash sale", icon: "M13 2L4 14h7l-1 8 9-12h-7z" },
  { href: "/admin/coupons", label: "Mã giảm giá", icon: "M3 9V5h18v4a3 3 0 0 0 0 6v4H3v-4a3 3 0 0 0 0-6zM9 15l6-6M9.5 9.5h.01M14.5 14.5h.01" },
  { href: "/admin/banners", label: "Banner", icon: "M3 5h18v14H3zM3 15l5-5 4 4 3-3 6 6" },
  { href: "/admin/compatibility-rules", label: "Luật tương thích", icon: "M8 7h12M8 7l3-3M8 7l3 3M16 17H4M16 17l-3-3M16 17l-3 3" },
  { href: "/admin/emails", label: "Email", icon: "M3 5h18v14H3zM3 7l9 6 9-6" },
];

export function AdminShell({ children }: { children: ReactNode }) {
  const { user, status } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (status === "guest") router.replace(`/login?next=${encodeURIComponent(window.location.pathname)}`);
  }, [status, router]);

  if (status !== "authenticated" || !user) {
    return (
      <div className="grid min-h-[60vh] place-items-center text-muted">
        <Spinner className="h-6 w-6" />
      </div>
    );
  }

  if (!isAdmin(user)) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <p className="text-5xl font-extrabold text-primary">403</p>
        <h1 className="mt-3 text-xl font-bold">Bạn không có quyền truy cập</h1>
        <p className="mt-2 text-muted">Trang quản trị chỉ dành cho tài khoản có quyền ADMIN.</p>
        <Link href="/" className="mt-6 inline-block font-semibold text-primary hover:underline">
          ← Về trang chủ
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 lg:flex-row">
      <aside className="lg:w-56 lg:shrink-0">
        <Suspense fallback={<SideNav active={null} />}>
          <ActiveSideNav />
        </Suspense>
      </aside>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

function ActiveSideNav() {
  const pathname = usePathname();
  // Work waiting in each section, refreshed on navigation and after an action.
  const { data: counts, reload } = useAsync(`admin-counts:${pathname}`, adminCounts);
  useEffect(() => {
    window.addEventListener(ADMIN_COUNTS_EVENT, reload);
    return () => window.removeEventListener(ADMIN_COUNTS_EVENT, reload);
  }, [reload]);
  const active =
    NAV.filter((n) => pathname === n.href || pathname.startsWith(n.href + "/")).sort(
      (a, b) => b.href.length - a.href.length,
    )[0]?.href ?? null;
  return <SideNav active={active} counts={counts} />;
}

function SideNav({ active, counts }: { active: string | null; counts?: Record<string, number> }) {
  return (
    <nav className="flex gap-1 overflow-x-auto rounded-xl border border-border bg-surface p-2 lg:sticky lg:top-28 lg:flex-col">
      <p className="hidden px-3 pb-2 pt-1 text-xs font-semibold uppercase tracking-wider text-muted lg:block">
        Quản trị
      </p>
      {NAV.map((n) => (
        <Link
          key={n.href}
          href={n.href}
          className={`flex shrink-0 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
            active === n.href ? "bg-primary text-primary-foreground" : "text-muted hover:bg-surface-muted hover:text-foreground"
          }`}
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d={n.icon} />
          </svg>
          {n.label}
          {!!counts?.[n.href] && (
            <span
              className={`grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-bold lg:ml-auto ${
                active === n.href ? "bg-primary-foreground text-primary" : "bg-primary text-primary-foreground"
              }`}
            >
              {counts[n.href] > 99 ? "99+" : counts[n.href]}
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {subtitle && <p className="text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
