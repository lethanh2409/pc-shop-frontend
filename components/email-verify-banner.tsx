"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { authFlowApi, RESEND_COOLDOWN_S } from "@/lib/auth-flows";
import { useHydrated } from "@/lib/use-hydrated";
import { Button } from "./ui";

const DISMISS_KEY = "pcshop.verifyBannerDismissed";

/** "Resend verification email" with the server's 60s cooldown mirrored in the UI. */
export function ResendVerificationButton({ compact = false }: { compact?: boolean }) {
  const { reloadUser } = useAuth();
  const [cooldown, setCooldown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function resend() {
    setBusy(true);
    setMsg(null);
    try {
      await authFlowApi.resendVerification();
      setMsg({ ok: true, text: "Đã gửi lại email xác minh. Vui lòng kiểm tra hộp thư." });
      setCooldown(RESEND_COOLDOWN_S);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setMsg({ ok: true, text: "Email của bạn đã được xác minh." });
        reloadUser();
      } else if (err instanceof ApiError && err.status === 429) {
        setMsg({ ok: false, text: "Bạn vừa yêu cầu gửi email. Vui lòng đợi 1 phút." });
        setCooldown(RESEND_COOLDOWN_S);
      } else {
        setMsg({ ok: false, text: (err as Error).message });
      }
    } finally {
      setBusy(false);
    }
  }

  const label = cooldown > 0 ? `Gửi lại sau ${cooldown}s` : "Gửi lại email xác minh";

  return (
    <span className={compact ? "inline-flex flex-wrap items-center gap-x-3 gap-y-1" : "block"}>
      {compact ? (
        <button
          type="button"
          onClick={resend}
          disabled={busy || cooldown > 0}
          className="font-semibold underline underline-offset-2 hover:no-underline disabled:no-underline disabled:opacity-60"
        >
          {busy ? "Đang gửi…" : label}
        </button>
      ) : (
        <Button onClick={resend} loading={busy} disabled={cooldown > 0}>
          {label}
        </Button>
      )}
      {msg && (
        <span role="status" className={`${compact ? "" : "mt-2 block"} text-sm ${msg.ok ? "text-success" : "text-danger"}`}>
          {msg.text}
        </span>
      )}
    </span>
  );
}

/** Thin banner under the header while the signed-in user's email is unverified. */
export function EmailVerifyBanner() {
  const { status, user } = useAuth();
  const pathname = usePathname();
  const hydrated = useHydrated();
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read per-tab preference after hydration
      if (sessionStorage.getItem(DISMISS_KEY) === "1") setDismissed(true);
    } catch {
      // storage blocked — just show the banner
    }
  }, []);

  if (!hydrated || status !== "authenticated" || user?.emailVerified !== false || dismissed) return null;
  if (pathname.startsWith("/admin") || pathname.startsWith("/verify-email")) return null;

  return (
    <div className="border-b border-amber-500/30 bg-amber-500/10 text-sm">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2">
        <span aria-hidden>✉</span>
        <span>
          Vui lòng xác minh email <b>{user.email}</b> bằng link chúng tôi đã gửi.
        </span>
        <ResendVerificationButton compact />
        <button
          type="button"
          aria-label="Ẩn thông báo"
          onClick={() => {
            setDismissed(true);
            try {
              sessionStorage.setItem(DISMISS_KEY, "1");
            } catch {
              // ignore
            }
          }}
          className="ml-auto rounded px-2 text-lg leading-none text-muted hover:text-foreground"
        >
          ×
        </button>
      </div>
    </div>
  );
}
