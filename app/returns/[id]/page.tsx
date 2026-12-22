import type { Metadata } from "next";
import { Suspense } from "react";
import { RequireAuth } from "@/components/require-auth";
import { Spinner } from "@/components/ui";
import { ReturnDetail } from "./return-detail";

export const metadata: Metadata = { title: "Chi tiết yêu cầu đổi trả" };

export default function ReturnPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <Suspense
        fallback={
          <div className="grid min-h-[40vh] place-items-center text-muted">
            <Spinner className="h-6 w-6" />
          </div>
        }
      >
        <RequireAuth>
          <ReturnDetail />
        </RequireAuth>
      </Suspense>
    </div>
  );
}
