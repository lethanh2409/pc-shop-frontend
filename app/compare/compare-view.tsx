"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { compareApi, MIN_COMPARE, parseIds } from "@/lib/compare";
import { useCompare } from "@/lib/compare-context";
import { useAsync } from "@/lib/use-async";
import { Alert, EmptyState, Spinner } from "@/components/ui";
import { CompareTable } from "./compare-table";

/**
 * The ids come from the URL (?ids=3,1), not from the saved list, so a comparison link can be
 * shared or bookmarked and still shows the same products.
 */
export function CompareView() {
  const ids = parseIds(useSearchParams().get("ids"));
  const router = useRouter();
  const { remove } = useCompare();
  const key = ids.length >= MIN_COMPARE ? ids.join(",") : null;
  const { data, error, loading } = useAsync(key, () => compareApi.get(ids));

  function removeColumn(id: number) {
    remove(id);
    const rest = ids.filter((x) => x !== id);
    router.replace(rest.length ? `/compare?ids=${rest.join(",")}` : "/compare");
  }

  return (
    <>
      <h1 className="text-2xl font-bold">So sánh sản phẩm</h1>
      <div className="mt-6">
        {key === null ? (
          <EmptyState>
            Chọn ít nhất {MIN_COMPARE} sản phẩm cùng loại bằng nút so sánh trên thẻ sản phẩm.{" "}
            <Link href="/products" className="font-semibold text-primary hover:underline">
              Xem sản phẩm
            </Link>
          </EmptyState>
        ) : error ? (
          <Alert>{error}</Alert>
        ) : loading || !data ? (
          <div className="grid min-h-[40vh] place-items-center text-muted">
            <Spinner className="h-6 w-6" />
          </div>
        ) : (
          <CompareTable comparison={data} onRemove={removeColumn} />
        )}
      </div>
    </>
  );
}
