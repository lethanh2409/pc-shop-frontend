import type { Metadata } from "next";
import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { CompareView } from "./compare-view";

export const metadata: Metadata = {
  title: "So sánh sản phẩm",
  description: "So sánh thông số kỹ thuật và giá của các linh kiện máy tính cạnh nhau.",
};

export default function ComparePage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <Suspense
        fallback={
          <div className="grid min-h-[40vh] place-items-center text-muted">
            <Spinner className="h-6 w-6" />
          </div>
        }
      >
        <CompareView />
      </Suspense>
    </div>
  );
}
