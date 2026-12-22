"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { stockAlertApi } from "@/lib/stock-alert";
import { useAsync } from "@/lib/use-async";
import { useHydrated } from "@/lib/use-hydrated";
import { ResendVerificationButton } from "./email-verify-banner";
import { Alert, Button } from "./ui";

/** "Báo khi có hàng" for an out-of-stock product. */
export function StockAlertButton({ productId, onBackInStock }: { productId: number; onBackInStock: () => void }) {
  const auth = useAuth();
  // The product page is rendered on the server, where the session is unknown.
  const status = useHydrated() ? auth.status : "loading";
  const { user } = auth;
  const router = useRouter();
  const signedIn = status === "authenticated";
  const check = useAsync(signedIn ? `stock-alert:${user?.username}:${productId}` : null, () => stockAlertApi.isSubscribed(productId));
  /** What the last click did; overrides the loaded state. */
  const [local, setLocal] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const subscribed = signedIn && (local ?? check.data ?? false);
  const unverified = signedIn && user?.emailVerified === false;

  async function toggle() {
    if (!signedIn) {
      router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (subscribed) await stockAlertApi.unsubscribe(productId);
      else await stockAlertApi.subscribe(productId);
      setLocal(!subscribed);
    } catch (err) {
      setError((err as Error).message);
      // 409 with a verified email means the product is on sale again.
      if (err instanceof ApiError && err.status === 409) onBackInStock();
    } finally {
      setBusy(false);
    }
  }

  if (unverified && !subscribed) {
    return (
      <p className="text-amber-600 dark:text-amber-400">
        Bạn cần xác minh email trước khi đăng ký. <ResendVerificationButton compact />
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          onClick={toggle}
          loading={busy}
          disabled={status === "loading" || (signedIn && check.loading)}
          variant={subscribed ? "outline" : "primary"}
        >
          {subscribed ? "Huỷ đăng ký" : "Báo khi có hàng"}
        </Button>
        {subscribed && (
          <span role="status" className="font-medium text-success">
            ✓ Đã đăng ký, chúng tôi sẽ gửi email{user?.email ? ` tới ${user.email}` : ""}.
          </span>
        )}
      </div>
      {error && <Alert>{error}</Alert>}
    </div>
  );
}
