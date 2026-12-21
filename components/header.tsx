"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useAuth } from "@/lib/auth-context";
import { useCart } from "@/lib/cart-context";
import { isAdmin as hasAdminRole } from "@/lib/types";
import { Logo } from "./ui";

const NAV = [
  { href: "/flash-sale", label: "⚡ Flash Sale" },
  { href: "/products", label: "Sản phẩm" },
  { href: "/build", label: "Build PC" },
  { href: "/#categories", label: "Danh mục" },
  { href: "/#brands", label: "Thương hiệu" },
];

export function Header() {
  return (
    <header className="sticky top-0 z-40">
      <div className="bg-ink text-ink-foreground/80 text-xs">
        <div className="mx-auto flex h-8 max-w-7xl items-center justify-between px-4">
          <span>Hotline: 1900 0000 · Miễn phí giao hàng đơn từ 5 triệu</span>
          <span className="hidden sm:inline">Bảo hành chính hãng · Đổi trả 7 ngày</span>
        </div>
      </div>
      <div className="border-b border-border bg-surface/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4">
          <Link href="/" aria-label="PC Shop – Trang chủ">
            <Logo />
          </Link>
          <nav className="hidden items-center gap-1 md:flex">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-md px-3 py-2 text-sm font-medium text-muted transition hover:bg-surface-muted hover:text-foreground"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <HeaderSearch />
          <div className="ml-auto flex items-center gap-1 md:ml-0">
            <CartButton />
            <UserArea />
          </div>
        </div>
      </div>
    </header>
  );
}

function HeaderSearch() {
  const router = useRouter();
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const keyword = String(new FormData(e.currentTarget).get("keyword") ?? "").trim();
    router.push(keyword ? `/products?keyword=${encodeURIComponent(keyword)}` : "/products");
  };
  return (
    <form onSubmit={onSubmit} role="search" className="relative ml-auto hidden max-w-sm flex-1 md:block">
      <input
        name="keyword"
        type="search"
        placeholder="Bạn cần tìm linh kiện gì?"
        aria-label="Tìm sản phẩm"
        className="h-10 w-full rounded-full border border-border bg-surface-muted pl-4 pr-10 text-sm outline-none transition focus:border-primary focus:bg-surface focus:ring-4 focus:ring-primary/15"
      />
      <button type="submit" aria-label="Tìm" className="absolute right-1 top-1 grid h-8 w-8 place-items-center rounded-full text-muted hover:text-primary">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
      </button>
    </form>
  );
}

function CartButton() {
  const { count } = useCart();
  return (
    <Link
      href="/cart"
      aria-label={`Giỏ hàng (${count} sản phẩm)`}
      className="relative grid h-10 w-10 place-items-center rounded-lg transition hover:bg-surface-muted"
    >
      <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h9.2a1 1 0 0 0 1-.8L20 8H6.2" />
        <circle cx="9.5" cy="20" r="1.3" />
        <circle cx="17" cy="20" r="1.3" />
      </svg>
      {count > 0 && (
        <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-[11px] font-bold text-primary-foreground">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}

function UserArea() {
  const { user, status, logout } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (status === "loading") {
    return <div className="h-10 w-36 animate-pulse rounded-lg bg-surface-muted" />;
  }

  if (!user) {
    return (
      <div className="flex items-center gap-2">
        <Link
          href="/login"
          className="rounded-lg px-4 py-2 text-sm font-semibold transition hover:bg-surface-muted"
        >
          Đăng nhập
        </Link>
        <Link
          href="/register"
          className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:bg-primary-hover"
        >
          Đăng ký
        </Link>
      </div>
    );
  }

  const name = user.fullName || user.username;
  const isAdmin = hasAdminRole(user);

  const handleLogout = async () => {
    setOpen(false);
    await logout();
    router.push("/");
  };

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex items-center gap-2.5 rounded-lg py-1.5 pl-1.5 pr-3 transition hover:bg-surface-muted"
      >
        <Avatar name={name} />
        <span className="hidden max-w-40 truncate text-sm font-semibold sm:inline">{name}</span>
        <svg viewBox="0 0 20 20" className="h-4 w-4 text-muted" fill="currentColor" aria-hidden>
          <path d="M5.25 7.5 10 12.25 14.75 7.5z" />
        </svg>
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-60 overflow-hidden rounded-xl border border-border bg-surface shadow-xl"
        >
          <div className="border-b border-border px-4 py-3">
            <p className="truncate font-semibold">{name}</p>
            <p className="truncate text-sm text-muted">{user.email ?? `@${user.username}`}</p>
            {isAdmin && (
              <span className="mt-1.5 inline-block rounded bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                ADMIN
              </span>
            )}
          </div>
          {isAdmin && (
            <Link
              href="/admin"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="block px-4 py-2.5 text-sm font-semibold text-primary hover:bg-surface-muted"
            >
              Trang quản trị
            </Link>
          )}
          <Link
            href="/orders"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="block px-4 py-2.5 text-sm hover:bg-surface-muted"
          >
            Đơn hàng của tôi
          </Link>
          <Link
            href="/returns"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="block px-4 py-2.5 text-sm hover:bg-surface-muted"
          >
            Đổi trả & bảo hành
          </Link>
          <Link
            href="/wishlist"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="block px-4 py-2.5 text-sm hover:bg-surface-muted"
          >
            Sản phẩm yêu thích
          </Link>
          <Link
            href="/stock-alerts"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="block px-4 py-2.5 text-sm hover:bg-surface-muted"
          >
            Chờ hàng về
          </Link>
          <Link
            href="/account/addresses"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="block px-4 py-2.5 text-sm hover:bg-surface-muted"
          >
            Sổ địa chỉ
          </Link>
          <Link
            href="/account"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="block px-4 py-2.5 text-sm hover:bg-surface-muted"
          >
            Tài khoản của tôi
          </Link>
          <Link
            href="/account/settings"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="block px-4 py-2.5 text-sm hover:bg-surface-muted"
          >
            Cài đặt tài khoản
          </Link>
          <button
            role="menuitem"
            onClick={handleLogout}
            className="block w-full px-4 py-2.5 text-left text-sm text-danger hover:bg-surface-muted"
          >
            Đăng xuất
          </button>
        </div>
      )}
    </div>
  );
}

export function Avatar({ name, size = "h-8 w-8 text-sm" }: { name: string; size?: string }) {
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-full bg-primary font-bold uppercase text-primary-foreground ${size}`}
    >
      {name.trim().charAt(0) || "?"}
    </span>
  );
}
