import type { Metadata } from "next";
import { ProductsManager } from "./products-manager";

export const metadata: Metadata = { title: "Sản phẩm" };

export default function AdminProductsPage() {
  return <ProductsManager />;
}
