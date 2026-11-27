import type { Metadata } from "next";
import { Suspense } from "react";
import { RequireAuth } from "@/components/require-auth";
import { Spinner } from "@/components/ui";
import { SavedBuilder } from "./saved-builder";

export const metadata: Metadata = { title: "Cấu hình PC" };

export default function SavedBuildPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <Suspense
        fallback={
          <div className="grid min-h-[50vh] place-items-center text-muted">
            <Spinner className="h-6 w-6" />
          </div>
        }
      >
        <RequireAuth>
          <SavedBuilder />
        </RequireAuth>
      </Suspense>
    </div>
  );
}
