"use client";

import { useParams } from "next/navigation";
import { productApi } from "@/lib/catalog";
import { useAsync } from "@/lib/use-async";
import { Alert, Spinner, StatusBadge } from "@/components/ui";
import { PageHeader } from "../../admin-shell";
import { ProductForm } from "../product-form";

export function EditProduct() {
  const { id } = useParams<{ id: string }>();
  const { data, error, loading } = useAsync(`product:${id}`, () => productApi.byIdAdmin(id));

  if (error) return <Alert>{error}</Alert>;
  if (loading || !data) return <Spinner className="h-6 w-6 text-muted" />;

  return (
    <>
      <PageHeader
        title="Sửa sản phẩm"
        subtitle={`#${data.id} · ${data.productName}`}
        action={<StatusBadge status={data.status} />}
      />
      {/* key: reset form state if navigating between products */}
      <ProductForm key={data.id} product={data} />
    </>
  );
}
