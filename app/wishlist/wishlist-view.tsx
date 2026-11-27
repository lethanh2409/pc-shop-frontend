"use client";

import Link from "next/link";
import { useState } from "react";
import { wishlistApi } from "@/lib/account";
import { useAsync } from "@/lib/use-async";
import { useWishlist } from "@/lib/wishlist-context";
import { ProductCard, ProductGridSkeleton } from "@/components/product-card";
import { Alert, EmptyState, Pagination } from "@/components/ui";

export function WishlistView() {
  const [page, setPage] = useState(0);
  const { count } = useWishlist();
  // Re-query when the heart count changes (e.g. un-hearting a card here).
  const { data, error } = useAsync(`wishlist:${page}:${count}`, () => wishlistApi.list(page, 20));

  return (
    <>
      <h1 className="mb-1 text-2xl font-bold tracking-tight">Sản phẩm yêu thích</h1>
      <p className="mb-5 text-sm text-muted">{data ? `${data.totalElements} sản phẩm` : ""}</p>
      {error && <Alert>{error}</Alert>}
      {!data ? (
        <ProductGridSkeleton count={4} />
      ) : data.content.length === 0 ? (
        <EmptyState>
          Chưa có sản phẩm yêu thích. Bấm ♡ trên sản phẩm để lưu lại.{" "}
          <Link href="/products" className="font-semibold text-primary hover:underline">
            Xem sản phẩm
          </Link>
        </EmptyState>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {data.content.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
      <div className="mt-6">
        <Pagination page={page} totalPages={data?.totalPages ?? 0} onChange={setPage} />
      </div>
    </>
  );
}
