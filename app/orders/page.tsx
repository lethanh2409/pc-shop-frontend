import type { Metadata } from "next";
import { RequireAuth } from "@/components/require-auth";
import { OrdersList } from "./orders-list";

export const metadata: Metadata = { title: "Đơn hàng của tôi" };

export default function OrdersPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <RequireAuth>
        <OrdersList />
      </RequireAuth>
    </div>
  );
}
