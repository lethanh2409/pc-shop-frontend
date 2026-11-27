import type { Metadata } from "next";
import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { FlashSaleDetail } from "./flash-sale-detail";

export const metadata: Metadata = { title: "Chi tiết flash sale" };

export default function AdminFlashSalePage() {
  return (
    <Suspense fallback={<Spinner className="h-6 w-6 text-muted" />}>
      <FlashSaleDetail />
    </Suspense>
  );
}
