"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { useWishlist } from "@/lib/wishlist-context";

export function WishlistButton({ productId, variant = "icon" }: { productId: number; variant?: "icon" | "full" }) {
  const { status } = useAuth();
  const { has, toggle } = useWishlist();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const active = has(productId);

  async function onClick(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (status !== "authenticated") {
      router.push(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
      return;
    }
    setBusy(true);
    setError(false);
    try {
      await toggle(productId);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  const heart = (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill={active ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
      <path d="M12 20s-7-4.4-9.3-9A5.2 5.2 0 0 1 12 6a5.2 5.2 0 0 1 9.3 5C19 15.6 12 20 12 20z" />
    </svg>
  );
  const label = active ? "Bỏ khỏi yêu thích" : "Thêm vào yêu thích";

  if (variant === "full") {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={busy}
        aria-pressed={active}
        className={`inline-flex h-12 items-center justify-center gap-2 rounded-lg border px-4 font-semibold transition disabled:opacity-60 ${
          active ? "border-primary bg-primary/5 text-primary" : "border-border hover:border-primary hover:text-primary"
        } ${error ? "border-danger" : ""}`}
        title={error ? "Không cập nhật được, thử lại" : label}
      >
        {heart}
        <span className="sr-only sm:not-sr-only">{active ? "Đã thích" : "Yêu thích"}</span>
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      aria-pressed={active}
      aria-label={label}
      title={error ? "Không cập nhật được, thử lại" : label}
      className={`grid h-9 w-9 place-items-center rounded-full bg-surface/90 shadow-sm backdrop-blur transition hover:scale-110 disabled:opacity-60 ${
        active ? "text-primary" : "text-muted hover:text-primary"
      }`}
    >
      {heart}
    </button>
  );
}
