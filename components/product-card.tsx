import Link from "next/link";
import { discountPercent, formatPrice } from "@/lib/catalog";
import type { Product } from "@/lib/catalog";
import { RemoteImage } from "./ui";
import { WishlistButton } from "./wishlist-button";
import { CompareButton } from "./compare-button";

export function ProductCard({
  product: p,
  soldQuantity,
  rank,
}: {
  product: Product;
  /** "Đã bán N" under the price (best sellers). */
  soldQuantity?: number;
  /** Ranking chip on the image (trending). */
  rank?: number;
}) {
  const pct = discountPercent(p);
  const soldOut = p.status === "OUT_OF_STOCK";
  return (
    <div className="relative">
    <Link
      href={`/products/${p.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-xl border border-border bg-surface transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg"
    >
      <div className="relative bg-white p-4">
        <RemoteImage
          src={p.thumbnail}
          alt={p.productName}
          sizes="(min-width: 1280px) 256px, (min-width: 640px) 30vw, 45vw"
          className={`aspect-square w-full transition group-hover:scale-105 ${soldOut ? "opacity-50" : ""}`}
        />
        {rank !== undefined && (
          <span className="absolute bottom-2 right-2 grid h-7 min-w-7 place-items-center rounded-full bg-ink px-1.5 text-xs font-bold text-white">
            #{rank}
          </span>
        )}
        {pct !== null && pct > 0 && (
          <span className="absolute left-2 top-2 rounded-md bg-primary px-2 py-0.5 text-xs font-bold text-primary-foreground">
            -{pct}%
          </span>
        )}
        {soldOut && (
          <span className="absolute bottom-2 left-2 rounded-md bg-ink/80 px-2 py-0.5 text-xs font-semibold text-white">
            Hết hàng
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 border-t border-border p-3.5">
        {p.brandName && <p className="text-xs font-semibold uppercase tracking-wide text-muted">{p.brandName}</p>}
        <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-semibold leading-5 group-hover:text-primary">
          {p.productName}
        </h3>
        <div className="mt-auto pt-2">
          <p className="text-lg font-bold text-primary tabular-nums">{formatPrice(p.finalPrice)}</p>
          {p.discountPrice !== null && (
            <p className="text-xs text-muted line-through tabular-nums">{formatPrice(p.price)}</p>
          )}
          {soldQuantity !== undefined && soldQuantity > 0 && (
            <p className="mt-1 text-xs text-muted">Đã bán {soldQuantity.toLocaleString("vi-VN")}</p>
          )}
        </div>
      </div>
    </Link>
      <div className="absolute right-2 top-2 flex flex-col gap-1.5">
        <WishlistButton productId={p.id} />
        <CompareButton product={p} />
      </div>
    </div>
  );
}

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="h-80 animate-pulse rounded-xl bg-surface-muted" />
      ))}
    </div>
  );
}
