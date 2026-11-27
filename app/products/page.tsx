import type { Metadata } from "next";
import { Suspense } from "react";
import { ProductGridSkeleton } from "@/components/product-card";
import { ProductBrowser } from "./product-browser";

export const metadata: Metadata = {
  title: "Sản phẩm",
  description: "Linh kiện máy tính chính hãng: CPU, VGA, mainboard, RAM, SSD và nhiều hơn nữa.",
};

export default function ProductsPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <Suspense fallback={<ProductGridSkeleton />}>
        <ProductBrowser />
      </Suspense>
    </div>
  );
}
