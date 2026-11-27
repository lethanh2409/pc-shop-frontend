import type { Metadata } from "next";
import { RequireAuth } from "@/components/require-auth";
import { WishlistView } from "./wishlist-view";

export const metadata: Metadata = { title: "Sản phẩm yêu thích" };

export default function WishlistPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <RequireAuth>
        <WishlistView />
      </RequireAuth>
    </div>
  );
}
