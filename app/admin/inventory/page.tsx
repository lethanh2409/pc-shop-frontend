import type { Metadata } from "next";
import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { StockHistory } from "./stock-history";

export const metadata: Metadata = { title: "Lịch sử kho" };

export default function AdminInventoryPage() {
  return (
    <Suspense fallback={<Spinner className="h-6 w-6 text-muted" />}>
      <StockHistory />
    </Suspense>
  );
}
