import type { Metadata } from "next";
import { RequireAuth } from "@/components/require-auth";
import { ReturnsList } from "./returns-list";

export const metadata: Metadata = { title: "Đổi trả & bảo hành" };

export default function ReturnsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <RequireAuth>
        <ReturnsList />
      </RequireAuth>
    </div>
  );
}
