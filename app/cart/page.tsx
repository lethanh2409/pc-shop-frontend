import type { Metadata } from "next";
import { RequireAuth } from "@/components/require-auth";
import { CartView } from "./cart-view";

export const metadata: Metadata = { title: "Giỏ hàng" };

export default function CartPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <RequireAuth>
        <CartView />
      </RequireAuth>
    </div>
  );
}
