import type { Metadata } from "next";
import { PageHeader } from "../../admin-shell";
import { ProductForm } from "../product-form";

export const metadata: Metadata = { title: "Thêm sản phẩm" };

export default function NewProductPage() {
  return (
    <>
      <PageHeader title="Thêm sản phẩm" />
      <ProductForm product={null} />
    </>
  );
}
