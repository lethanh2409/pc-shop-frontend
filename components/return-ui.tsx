import Link from "next/link";
import { formatPrice } from "@/lib/catalog";
import { refundOf, RETURN_FLOW, RETURN_REASON, RETURN_STATUS, RETURN_TYPE } from "@/lib/returns";
import type { ReturnRequest, ReturnStatus } from "@/lib/returns";
import { formatDateTime, PAYMENT_METHOD } from "@/lib/shop";
import { RemoteImage } from "./ui";

export function ReturnStatusBadge({ status }: { status: ReturnStatus }) {
  const meta = RETURN_STATUS[status] ?? { label: status, className: "bg-muted/15 text-muted" };
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${meta.className}`}>
      {meta.label}
    </span>
  );
}

export function ReturnProgress({ request: r }: { request: ReturnRequest }) {
  if (r.status === "REJECTED" || r.status === "CANCELLED") {
    const at = r.history.findLast((h) => h.status === r.status);
    return (
      <div className="text-sm">
        <p className="font-semibold">{r.status === "REJECTED" ? "Yêu cầu bị từ chối" : "Yêu cầu đã huỷ"}</p>
        {at && (
          <p className="mt-0.5 break-words text-muted">
            {formatDateTime(at.createdAt)}
            {at.note ? ` · ${at.note}` : ""}
          </p>
        )}
      </div>
    );
  }
  const current = RETURN_FLOW.indexOf(r.status);
  return (
    <ol className="grid grid-cols-4">
      {RETURN_FLOW.map((s, i) => {
        const done = i <= current;
        const when = r.history.find((h) => h.status === s)?.createdAt;
        return (
          <li key={s} className="relative flex flex-col items-center text-center">
            {i > 0 && (
              <span aria-hidden className={`absolute right-1/2 top-4 h-0.5 w-full -translate-y-1/2 ${done ? "bg-primary" : "bg-border"}`} />
            )}
            <span
              className={`relative z-10 grid h-8 w-8 place-items-center rounded-full text-sm font-bold ${
                done ? "bg-primary text-primary-foreground" : "border-2 border-border bg-surface text-muted"
              }`}
            >
              {done ? "✓" : i + 1}
            </span>
            <span className={`mt-2 text-xs font-semibold sm:text-sm ${done ? "" : "text-muted"}`}>{RETURN_STATUS[s].label}</span>
            {when && <span className="text-[11px] text-muted">{formatDateTime(when)}</span>}
          </li>
        );
      })}
    </ol>
  );
}

export function ReturnItems({ request: r, linkProducts }: { request: ReturnRequest; linkProducts?: boolean }) {
  return (
    <ul className="divide-y divide-border">
      {r.items.map((it) => (
        <li key={it.id} className="flex items-center gap-4 py-3">
          <RemoteImage src={it.thumbnail} alt={it.productName} className="h-14 w-14 shrink-0 rounded-lg border border-border bg-white" />
          <div className="min-w-0 flex-1">
            <p className="line-clamp-2 font-medium">
              {linkProducts && it.slug ? (
                <Link href={`/products/${it.slug}`} className="hover:text-primary">
                  {it.productName}
                </Link>
              ) : (
                it.productName
              )}
            </p>
            <p className="text-sm text-muted">
              Số lượng: {it.quantity}
              {it.unitPrice !== undefined ? ` · Giá đã mua ${formatPrice(it.unitPrice)}` : ""}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function ReturnInfo({ request: r }: { request: ReturnRequest }) {
  const refund = refundOf(r);
  const rows: [string, string | null | undefined][] = [
    ["Yêu cầu", RETURN_TYPE[r.type]?.label ?? r.type],
    ["Lý do", RETURN_REASON[r.reason] ?? r.reason],
    ["Thanh toán đơn", r.paymentMethod && (PAYMENT_METHOD[r.paymentMethod] ?? r.paymentMethod)],
    ["TK nhận tiền", r.refundAccount],
  ];
  return (
    <>
      <dl className="space-y-2 text-sm">
        {rows.map(
          ([label, value]) =>
            value && (
              <div key={label} className="flex justify-between gap-4">
                <dt className="shrink-0 text-muted">{label}</dt>
                <dd className="min-w-0 break-words text-right font-medium">{value}</dd>
              </div>
            ),
        )}
        {refund !== null && (
          <div className="flex items-baseline justify-between gap-4 border-t border-border pt-3">
            <dt className="font-semibold">{r.status === "COMPLETED" ? "Số tiền hoàn" : "Dự kiến hoàn"}</dt>
            <dd className="text-xl font-extrabold text-primary tabular-nums">{formatPrice(refund)}</dd>
          </div>
        )}
      </dl>
      {refund !== null && <p className="mt-2 text-xs text-muted">Đã trừ phần mã giảm giá và phí (nếu có), không gồm phí vận chuyển.</p>}
    </>
  );
}

export function ReturnDescription({ request: r }: { request: ReturnRequest }) {
  return (
    <>
      <p className="whitespace-pre-line break-words text-sm leading-6">{r.description || "—"}</p>
      {r.imageUrls.length > 0 && (
        <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-5">
          {r.imageUrls.map((url, i) => (
            <a key={url} href={url} target="_blank" rel="noreferrer" className="overflow-hidden rounded-lg border border-border bg-white">
              <RemoteImage src={url} alt={`Ảnh minh hoạ ${i + 1}`} sizes="128px" className="aspect-square w-full" />
            </a>
          ))}
        </div>
      )}
    </>
  );
}

export function ReturnHistoryList({ request: r }: { request: ReturnRequest }) {
  if (!r.history.length) return <p className="text-sm text-muted">Chưa có lịch sử.</p>;
  return (
    <ol className="relative space-y-4 border-l-2 border-border pl-5">
      {[...r.history].reverse().map((h, i) => (
        <li key={i} className="relative">
          <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 border-surface bg-primary" />
          <div className="flex flex-wrap items-center gap-2">
            <ReturnStatusBadge status={h.status} />
            <span className="text-xs text-muted">{formatDateTime(h.createdAt)}</span>
          </div>
          {(h.note || h.changedBy) && (
            <p className="mt-1 break-words text-sm text-muted">
              {h.note}
              {h.changedBy ? `${h.note ? " · " : ""}bởi ${h.changedBy}` : ""}
            </p>
          )}
        </li>
      ))}
    </ol>
  );
}
