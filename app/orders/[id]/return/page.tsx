import type { Metadata } from "next";
import { Suspense } from "react";
import { RequireAuth } from "@/components/require-auth";
import { Spinner } from "@/components/ui";
import { ReturnRequestForm } from "./return-request-form";

export const metadata: Metadata = { title: "Yêu cầu đổi trả / bảo hành" };

export default function CreateReturnPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <Suspense
        fallback={
          <div className="grid min-h-[40vh] place-items-center text-muted">
            <Spinner className="h-6 w-6" />
          </div>
        }
      >
        <RequireAuth>
          <ReturnRequestForm />
        </RequireAuth>
      </Suspense>
    </div>
  );
}
