"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { useCart } from "@/lib/cart-context";
import type { Product } from "@/lib/catalog";
import { MAX_LINE_QTY } from "@/lib/shop";
import { QuantityStepper } from "@/components/quantity-stepper";
import { StockAlertButton } from "@/components/stock-alert-button";
import { Alert, Button } from "@/components/ui";

export function AddToCart({ product: p, onRefresh }: { product: Product; onRefresh: () => void }) {
  const { status } = useAuth();
  const { add, cart } = useCart();
  const router = useRouter();
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState<"add" | "buy" | null>(null);
  const [message, setMessage] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const soldOut = p.status !== "ACTIVE";
  const inCart = cart?.items.find((i) => i.productId === p.id)?.quantity ?? 0;
  const max = Math.max(1, Math.min(MAX_LINE_QTY - inCart, p.stock ?? MAX_LINE_QTY));

  async function submit(mode: "add" | "buy") {
    if (status !== "authenticated") {
      router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    setBusy(mode);
    setMessage(null);
    try {
      await add(p.id, qty);
      if (mode === "buy") {
        router.push("/cart");
        return;
      }
      setMessage({ kind: "success", text: `Đã thêm ${qty} sản phẩm vào giỏ hàng.` });
      setQty(1);
    } catch (err) {
      setMessage({ kind: "error", text: (err as Error).message });
    }
    setBusy(null);
  }

  if (soldOut) {
    return (
      <div className="mt-6 rounded-xl border border-border bg-surface-muted/60 p-4 text-sm">
        <p className="font-semibold">Sản phẩm tạm hết hàng</p>
        <p className="mb-3 mt-0.5 text-muted">Đăng ký để nhận email ngay khi có hàng trở lại.</p>
        <StockAlertButton productId={p.id} onBackInStock={onRefresh} />
      </div>
    );
  }

  return (
    <div className="mt-6 space-y-3">
      <div className="flex items-center gap-3">
        <span className="text-sm font-medium">Số lượng</span>
        <QuantityStepper value={qty} min={1} max={max} onChange={setQty} disabled={busy !== null} />
        {inCart > 0 && <span className="text-sm text-muted">Đã có {inCart} trong giỏ</span>}
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button
          variant="outline"
          className="h-12 flex-1 border-primary text-primary hover:bg-primary/5"
          loading={busy === "add"}
          disabled={busy !== null}
          onClick={() => submit("add")}
        >
          Thêm vào giỏ
        </Button>
        <Button className="h-12 flex-1 text-base" loading={busy === "buy"} disabled={busy !== null} onClick={() => submit("buy")}>
          Mua ngay
        </Button>
      </div>
      {message && (
        <Alert kind={message.kind}>
          {message.text}{" "}
          {message.kind === "success" && (
            <Link href="/cart" className="font-semibold underline">
              Xem giỏ hàng
            </Link>
          )}
        </Alert>
      )}
    </div>
  );
}
