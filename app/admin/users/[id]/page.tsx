import type { Metadata } from "next";
import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { UserDetailView } from "./user-detail";

export const metadata: Metadata = { title: "Chi tiết người dùng" };

export default function AdminUserPage() {
  return (
    <Suspense fallback={<Spinner className="h-6 w-6 text-muted" />}>
      <UserDetailView />
    </Suspense>
  );
}
