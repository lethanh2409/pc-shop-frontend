import type { Metadata } from "next";
import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { AdminOrderDetail } from "./admin-order-detail";

export const metadata: Metadata = { title: "Chi tiết đơn hàng" };

export default function AdminOrderPage() {
  return (
    <Suspense fallback={<Spinner className="h-6 w-6 text-muted" />}>
      <AdminOrderDetail />
    </Suspense>
  );
}
