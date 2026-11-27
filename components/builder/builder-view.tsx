"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { formatPrice } from "@/lib/catalog";
import { SLOT_META, SLOTS } from "@/lib/builder";
import type { BuildItem, Compatibility, CompatIssue, Slot } from "@/lib/builder";
import { QuantityStepper } from "@/components/quantity-stepper";
import { RemoteImage, Spinner } from "@/components/ui";

interface Props {
  items: BuildItem[];
  totalPrice: number;
  compatibility: Compatibility | null;
  /** Compatibility is being (re)computed. */
  checking?: boolean;
  disabled?: boolean;
  onPick: (slot: Slot) => void;
  onQty: (item: BuildItem, qty: number) => void;
  onRemove: (item: BuildItem) => void;
  /** Buttons under the summary (save, add to cart…). */
  actions: ReactNode;
}

export function BuilderView({ items, totalPrice, compatibility, checking, disabled, onPick, onQty, onRemove, actions }: Props) {
  const issuesFor = (productId: number) =>
    compatibility?.issues.filter((i) => i.productIds.includes(productId)) ?? [];
  const other = items.filter((i) => !i.slot);

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <ul className="space-y-3 lg:col-span-2">
        {SLOTS.map((meta) => {
          const inSlot = items.filter((i) => i.slot === meta.slot);
          const missing = compatibility?.missingSlots.includes(meta.slot);
          return (
            <li
              key={meta.slot}
              className={`rounded-2xl border bg-surface ${missing ? "border-amber-500/40" : "border-border"}`}
            >
              <div className="flex items-center gap-3 px-4 py-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d={meta.icon} />
                  </svg>
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">
                    {meta.label}
                    {meta.required && <span className="ml-1.5 text-xs font-medium text-primary">bắt buộc</span>}
                  </p>
                  {inSlot.length === 0 && <p className="text-sm text-muted">Chưa chọn</p>}
                </div>
                {(inSlot.length === 0 || inSlot.length < meta.maxProducts) && (
                  <button
                    onClick={() => onPick(meta.slot)}
                    disabled={disabled}
                    className="shrink-0 rounded-lg border border-primary px-3 py-1.5 text-sm font-semibold text-primary transition hover:bg-primary hover:text-primary-foreground disabled:opacity-50"
                  >
                    {inSlot.length === 0 ? "+ Chọn" : "+ Thêm"}
                  </button>
                )}
              </div>
              {inSlot.length > 0 && (
                <ul className="divide-y divide-border border-t border-border">
                  {inSlot.map((it) => (
                    <ItemRow
                      key={it.productId}
                      item={it}
                      maxQty={meta.maxQty}
                      issues={issuesFor(it.productId)}
                      disabled={disabled}
                      onChange={meta.maxProducts === 1 ? () => onPick(meta.slot) : undefined}
                      onQty={(q) => onQty(it, q)}
                      onRemove={() => onRemove(it)}
                    />
                  ))}
                </ul>
              )}
            </li>
          );
        })}
        {other.length > 0 && (
          <li className="rounded-2xl border border-border bg-surface">
            <p className="px-4 py-3 font-semibold">Khác</p>
            <ul className="divide-y divide-border border-t border-border">
              {other.map((it) => (
                <ItemRow
                  key={it.productId}
                  item={it}
                  maxQty={1}
                  issues={issuesFor(it.productId)}
                  disabled={disabled}
                  onQty={(q) => onQty(it, q)}
                  onRemove={() => onRemove(it)}
                />
              ))}
            </ul>
          </li>
        )}
      </ul>

      <aside className="h-fit space-y-4 lg:sticky lg:top-28">
        <Summary items={items} totalPrice={totalPrice} compatibility={compatibility} checking={checking} />
        <div className="space-y-2">{actions}</div>
      </aside>
    </div>
  );
}

function ItemRow({
  item: it,
  maxQty,
  issues,
  disabled,
  onChange,
  onQty,
  onRemove,
}: {
  item: BuildItem;
  maxQty: number;
  issues: CompatIssue[];
  disabled?: boolean;
  onChange?: () => void;
  onQty: (q: number) => void;
  onRemove: () => void;
}) {
  const hasError = issues.some((i) => i.severity === "ERROR");
  return (
    <li className={`px-4 py-3 ${hasError ? "bg-danger/5" : ""}`}>
      <div className="flex gap-3">
        <RemoteImage src={it.thumbnail} alt={it.productName} className="h-16 w-16 shrink-0 rounded-lg border border-border bg-white" />
        <div className="min-w-0 flex-1">
          {it.slug ? (
            <Link href={`/products/${it.slug}`} target="_blank" className="line-clamp-2 text-sm font-semibold hover:text-primary">
              {it.productName}
            </Link>
          ) : (
            <p className="line-clamp-2 text-sm font-semibold">{it.productName}</p>
          )}
          <p className="mt-0.5 text-sm font-bold text-primary tabular-nums">{formatPrice(it.unitPrice)}</p>
          {it.status === "OUT_OF_STOCK" && <p className="text-xs font-medium text-amber-600 dark:text-amber-400">Tạm hết hàng</p>}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2">
          {maxQty > 1 ? (
            <QuantityStepper value={it.quantity} min={1} max={maxQty} onChange={onQty} disabled={disabled} />
          ) : null}
          <div className="flex gap-1">
            {onChange && (
              <button onClick={onChange} disabled={disabled} className="rounded-md px-2 py-1 text-xs font-semibold hover:bg-surface-muted disabled:opacity-50">
                Đổi
              </button>
            )}
            <button onClick={onRemove} disabled={disabled} className="rounded-md px-2 py-1 text-xs font-semibold text-danger hover:bg-danger/10 disabled:opacity-50">
              Bỏ
            </button>
          </div>
        </div>
      </div>
      {issues.length > 0 && (
        <ul className="mt-2 space-y-1">
          {issues.map((i, k) => (
            <IssueLine key={k} issue={i} />
          ))}
        </ul>
      )}
    </li>
  );
}

const STATUS_UI = {
  COMPATIBLE: { label: "Tương thích", cls: "bg-success/15 text-success", icon: "✓" },
  INCOMPATIBLE: { label: "Không tương thích", cls: "bg-danger/15 text-danger", icon: "✕" },
  UNKNOWN: { label: "Chưa đủ thông tin", cls: "bg-amber-500/15 text-amber-600 dark:text-amber-400", icon: "?" },
} as const;

function Summary({
  items,
  totalPrice,
  compatibility: c,
  checking,
}: {
  items: BuildItem[];
  totalPrice: number;
  compatibility: Compatibility | null;
  checking?: boolean;
}) {
  const ui = c ? (STATUS_UI[c.status] ?? STATUS_UI.UNKNOWN) : null;
  // Issues not tied to a product shown in the list (power, slot count…).
  const shown = new Set(items.map((i) => i.productId));
  const general = c?.issues.filter((i) => !i.productIds.some((id) => shown.has(id))) ?? [];

  return (
    <div className="space-y-4 rounded-2xl border border-border bg-surface p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">Tóm tắt cấu hình</h2>
        {checking ? (
          <Spinner className="h-4 w-4 text-muted" />
        ) : (
          ui && (
            <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${ui.cls}`}>
              {ui.icon} {ui.label}
            </span>
          )
        )}
      </div>

      <dl className="space-y-2 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted">Số linh kiện</dt>
          <dd className="font-medium">{items.reduce((s, i) => s + i.quantity, 0)}</dd>
        </div>
        {c?.estimatedPowerWatts != null && (
          <div className="flex justify-between">
            <dt className="text-muted">Công suất ước tính</dt>
            <dd className="font-medium tabular-nums">{c.estimatedPowerWatts} W</dd>
          </div>
        )}
        <div className="flex items-baseline justify-between border-t border-border pt-3">
          <dt className="font-semibold">Tổng tiền</dt>
          <dd className="text-2xl font-extrabold text-primary tabular-nums">{formatPrice(totalPrice)}</dd>
        </div>
      </dl>

      {c && c.missingSlots.length > 0 && (
        <p className="rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-700 dark:text-amber-300">
          Còn thiếu: {c.missingSlots.map((s) => SLOT_META[s].label).join(", ")}
        </p>
      )}
      {general.length > 0 && (
        <ul className="space-y-1.5">
          {general.map((i, k) => (
            <IssueLine key={k} issue={i} />
          ))}
        </ul>
      )}
      {!items.length && <p className="text-sm text-muted">Bắt đầu bằng việc chọn CPU hoặc bo mạch chủ.</p>}
    </div>
  );
}

function IssueLine({ issue }: { issue: CompatIssue }) {
  const error = issue.severity === "ERROR";
  return (
    <li className={`flex gap-2 text-xs ${error ? "text-danger" : "text-amber-700 dark:text-amber-300"}`}>
      <span aria-hidden className="mt-px font-bold">{error ? "✕" : "!"}</span>
      <span>{issue.message}</span>
    </li>
  );
}
