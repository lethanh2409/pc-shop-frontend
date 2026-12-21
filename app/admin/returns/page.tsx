import type { Metadata } from "next";
import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { ReturnsManager } from "./returns-manager";

export const metadata: Metadata = { title: "Đổi trả & bảo hành" };

export default function AdminReturnsPage() {
  return (
    <Suspense fallback={<Spinner className="h-6 w-6 text-muted" />}>
      <ReturnsManager />
    </Suspense>
  );
}
