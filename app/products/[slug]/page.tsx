import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { ProductDetail } from "./product-detail";

export default function ProductPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <Suspense
        fallback={
          <div className="grid min-h-[50vh] place-items-center text-muted">
            <Spinner className="h-6 w-6" />
          </div>
        }
      >
        <ProductDetail />
      </Suspense>
    </div>
  );
}
