"use client";

import { useState } from "react";
import { myReviews, reviewApi } from "@/lib/account";
import type { Review } from "@/lib/account";
import { Modal } from "@/components/modal";
import { ReviewForm, Stars } from "@/components/reviews";

/** Review button for one product of a COMPLETED order. */
export function ReviewAction({ orderId, productId, productName }: { orderId: number; productId: number; productName: string }) {
  // Rendered only for signed-in users on the client, so localStorage is available.
  const [mine, setMine] = useState<Review | undefined>(() => myReviews.get(orderId, productId));
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    if (!mine || !confirm("Xoá đánh giá này?")) return;
    setError(null);
    try {
      await reviewApi.remove(mine.id);
      myReviews.set(orderId, productId, null);
      setMine(undefined);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div className="mt-1.5">
      {mine ? (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Stars value={mine.rating} size="h-3.5 w-3.5" />
          <span className="text-muted">Bạn đã đánh giá</span>
          <button onClick={() => setOpen(true)} className="font-semibold text-primary hover:underline">
            Sửa
          </button>
          <button onClick={remove} className="font-semibold text-danger hover:underline">
            Xoá
          </button>
        </div>
      ) : (
        <button
          onClick={() => setOpen(true)}
          className="rounded-md border border-primary px-2.5 py-1 text-xs font-semibold text-primary transition hover:bg-primary hover:text-primary-foreground"
        >
          ★ Đánh giá
        </button>
      )}
      {error && <p className="mt-1 text-xs text-danger">{error}</p>}
      <Modal open={open} title={`Đánh giá · ${productName}`} onClose={() => setOpen(false)}>
        {open && (
          <ReviewForm
            orderId={orderId}
            productId={productId}
            existing={mine}
            onSaved={(r) => {
              myReviews.set(orderId, productId, r);
              setMine(r);
              setOpen(false);
            }}
          />
        )}
      </Modal>
    </div>
  );
}
