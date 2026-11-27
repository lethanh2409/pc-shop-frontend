import type { Metadata } from "next";
import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { EditProduct } from "./edit-product";

export const metadata: Metadata = { title: "Sửa sản phẩm" };

export default function EditProductPage() {
  return (
    <Suspense fallback={<Spinner className="h-6 w-6 text-muted" />}>
      <EditProduct />
    </Suspense>
  );
}
