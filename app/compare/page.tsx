import type { Metadata } from "next";
import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { CompareView } from "./compare-view";

export const metadata: Metadata = { title: "So sánh sản phẩm" };

export default function ComparePage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <h1 className="mb-5 text-2xl font-bold tracking-tight">So sánh sản phẩm</h1>
      <Suspense fallback={<Spinner className="h-6 w-6 text-muted" />}>
        <CompareView />
      </Suspense>
    </div>
  );
}
