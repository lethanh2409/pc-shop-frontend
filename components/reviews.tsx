"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { reviewApi } from "@/lib/account";
import type { Review } from "@/lib/account";
import { useAuth } from "@/lib/auth-context";
import { formatDateTime } from "@/lib/shop";
import { isAdmin } from "@/lib/types";
import { useAsync } from "@/lib/use-async";
import { ImageListInput } from "./image-upload";
import { Alert, Button, Pagination, RemoteImage, TextareaField } from "./ui";

export function Stars({ value, size = "h-4 w-4" }: { value: number; size?: string }) {
  return (
    <span className="inline-flex text-amber-400" aria-label={`${value} trên 5 sao`}>
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = Math.max(0, Math.min(1, value - i + 1));
        return (
          <span key={i} className={`relative ${size}`}>
            <svg viewBox="0 0 24 24" className={`absolute inset-0 ${size} text-border`} fill="currentColor" aria-hidden>
              <path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z" />
            </svg>
            <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
              <svg viewBox="0 0 24 24" className={size} fill="currentColor" aria-hidden>
                <path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z" />
              </svg>
            </span>
          </span>
        );
      })}
    </span>
  );
}

export function StarInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const [hover, setHover] = useState(0);
  const labels = ["", "Rất tệ", "Tệ", "Bình thường", "Tốt", "Tuyệt vời"];
  const shown = hover || value;
  return (
    <div className="flex items-center gap-3">
      <div className="flex" role="radiogroup" aria-label="Số sao" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((i) => (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={value === i}
            aria-label={`${i} sao`}
            onMouseEnter={() => setHover(i)}
            onClick={() => onChange(i)}
            className={`p-0.5 text-3xl leading-none transition ${i <= shown ? "text-amber-400" : "text-border"}`}
          >
            ★
          </button>
        ))}
      </div>
      <span className="text-sm font-medium text-muted">{labels[shown]}</span>
    </div>
  );
}

/** Rating summary + paginated review list for the product page. */
export function ProductReviews({ productId }: { productId: number }) {
  const { user } = useAuth();
  const admin = isAdmin(user);
  const [page, setPage] = useState(0);
  const [tick, setTick] = useState(0);
  const summary = useAsync(`rs:${productId}:${tick}`, () => reviewApi.summary(productId));
  const list = useAsync(`rv:${productId}:${page}:${tick}`, () => reviewApi.list(productId, page, 5));
  const [zoom, setZoom] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function adminDelete(r: Review) {
    if (!confirm(`Xoá đánh giá của ${r.reviewerName}?`)) return;
    setError(null);
    try {
      await reviewApi.adminRemove(r.id);
      setTick((t) => t + 1);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  const s = summary.data;
  return (
    <section id="reviews" className="mt-8 scroll-mt-28 rounded-2xl border border-border bg-surface p-6">
      <h2 className="text-lg font-bold">Đánh giá sản phẩm</h2>
      {error && (
        <div className="mt-3">
          <Alert>{error}</Alert>
        </div>
      )}
      {s && (
        <div className="mt-4 grid gap-6 border-b border-border pb-6 sm:grid-cols-[auto_1fr] sm:items-center">
          <div className="text-center sm:px-6">
            <p className="text-5xl font-extrabold tabular-nums">{s.averageRating != null ? s.averageRating.toFixed(1) : "—"}</p>
            <Stars value={s.averageRating ?? 0} size="h-5 w-5" />
            <p className="mt-1 text-sm text-muted">{s.totalReviews} đánh giá</p>
          </div>
          <ul className="space-y-1.5">
            {([5, 4, 3, 2, 1] as const).map((star) => {
              const n = s.countByStar[star];
              const pct = s.totalReviews ? (n / s.totalReviews) * 100 : 0;
              return (
                <li key={star} className="flex items-center gap-3 text-sm">
                  <span className="w-10 shrink-0 text-muted">{star} ★</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface-muted">
                    <span className="block h-full rounded-full bg-amber-400" style={{ width: `${pct}%` }} />
                  </span>
                  <span className="w-8 shrink-0 text-right tabular-nums text-muted">{n}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {list.data && list.data.content.length === 0 ? (
        <p className="mt-6 text-sm text-muted">
          Chưa có đánh giá nào. Khách đã mua và nhận hàng có thể đánh giá trong trang chi tiết đơn hàng.
        </p>
      ) : (
        <ul className={`divide-y divide-border ${list.loading ? "opacity-60" : ""}`}>
          {list.data?.content.map((r) => (
            <li key={r.id} className="py-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">{r.reviewerName}</p>
                  <div className="mt-0.5 flex items-center gap-2">
                    <Stars value={r.rating} />
                    <span className="text-xs text-muted">{formatDateTime(r.createdAt)}</span>
                  </div>
                </div>
                {admin && (
                  <button onClick={() => adminDelete(r)} className="rounded-md px-2 py-1 text-xs font-semibold text-danger hover:bg-danger/10">
                    Xoá (admin)
                  </button>
                )}
              </div>
              {r.comment && <p className="mt-2 whitespace-pre-line text-sm leading-6">{r.comment}</p>}
              {r.imageUrls.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {r.imageUrls.map((u) => (
                    <button key={u} onClick={() => setZoom(u)} className="overflow-hidden rounded-lg border border-border bg-white" aria-label="Xem ảnh">
                      <RemoteImage src={u} alt="Ảnh đánh giá" className="h-20 w-20" />
                    </button>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <Pagination page={page} totalPages={list.data?.totalPages ?? 0} onChange={setPage} />

      {zoom && (
        <button
          onClick={() => setZoom(null)}
          className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4"
          aria-label="Đóng ảnh"
        >
          <RemoteImage src={zoom} alt="Ảnh đánh giá" sizes="90vw" className="max-h-[85vh] max-w-full rounded-lg" />
        </button>
      )}
    </section>
  );
}

/** Create or edit a review for one product of a completed order. */
export function ReviewForm({
  orderId,
  productId,
  existing,
  onSaved,
}: {
  orderId: number;
  productId: number;
  existing?: Review;
  onSaved: (r: Review) => void;
}) {
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [comment, setComment] = useState(existing?.comment ?? "");
  const [images, setImages] = useState<string[]>(existing?.imageUrls ?? []);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (rating < 1) return setError("Vui lòng chọn số sao");
    if (comment.length > 2000) return setError("Nhận xét tối đa 2000 ký tự");
    setSaving(true);
    setError(null);
    try {
      const body = { rating, comment: comment.trim(), imageUrls: images };
      const r = existing ? await reviewApi.update(existing.id, body) : await reviewApi.create(orderId, { productId, ...body });
      onSaved(r);
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {error && <Alert>{error}</Alert>}
      <StarInput value={rating} onChange={setRating} />
      <TextareaField
        label="Nhận xét"
        name="comment"
        rows={4}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder="Sản phẩm dùng thế nào? Có đúng mô tả không?"
        hint={`${comment.length}/2000`}
      />
      <ImageListInput label="Ảnh thực tế" value={images} onChange={setImages} purpose="REVIEW" max={5} />
      <div className="flex justify-end">
        <Button type="submit" loading={saving}>
          {existing ? "Lưu đánh giá" : "Gửi đánh giá"}
        </Button>
      </div>
    </form>
  );
}
