import type { Metadata } from "next";
import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { AdminReturnDetail } from "./admin-return-detail";

export const metadata: Metadata = { title: "Chi tiết yêu cầu đổi trả" };

export default function AdminReturnPage() {
  return (
    <Suspense fallback={<Spinner className="h-6 w-6 text-muted" />}>
      <AdminReturnDetail />
    </Suspense>
  );
}
