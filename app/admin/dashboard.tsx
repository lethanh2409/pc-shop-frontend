"use client";

import Link from "next/link";
import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { formatPrice } from "@/lib/catalog";
import {
  compactVnd,
  dashboardApi,
  daysAgo,
  MAX_DAY_POINTS,
  MAX_RANGE_DAYS,
  rangeDays,
  toIsoDate,
} from "@/lib/dashboard";
import type { DateRange, GroupBy, LowStockProduct, Metric, RevenuePoint } from "@/lib/dashboard";
import { inventoryApi, ORDER_FLOW, ORDER_STATUS } from "@/lib/shop";
import type { OrderStatus } from "@/lib/shop";
import { useAsync } from "@/lib/use-async";
import { Modal } from "@/components/modal";
import { Alert, Button, Field, Pagination, Spinner } from "@/components/ui";
import { PageHeader } from "./admin-shell";
import { CategoryBars, RevenueChart, RevenueTable } from "./dashboard-charts";
import type { RevenueMeasure } from "./dashboard-charts";
import { useNotice } from "./table";

type Preset = "7d" | "30d" | "90d" | "month" | "year" | "custom";

const PRESETS: { key: Exclude<Preset, "custom">; label: string }[] = [
  { key: "7d", label: "7 ngày" },
  { key: "30d", label: "30 ngày" },
  { key: "90d", label: "90 ngày" },
  { key: "month", label: "Tháng này" },
  { key: "year", label: "Năm nay" },
];

function presetRange(p: Exclude<Preset, "custom">): DateRange {
  const today = new Date();
  const to = toIsoDate(today);
  switch (p) {
    case "7d":
      return { from: toIsoDate(daysAgo(6, today)), to };
    case "30d":
      return { from: toIsoDate(daysAgo(29, today)), to };
    case "90d":
      return { from: toIsoDate(daysAgo(89, today)), to };
    case "month":
      return { from: toIsoDate(new Date(today.getFullYear(), today.getMonth(), 1)), to };
    case "year":
      return { from: `${today.getFullYear()}-01-01`, to };
  }
}

const fmtRange = (r: DateRange) => {
  const f = (s: string) => s.split("-").reverse().join("/");
  return r.from === r.to ? f(r.from) : `${f(r.from)} – ${f(r.to)}`;
};

export function Dashboard() {
  const [preset, setPreset] = useState<Preset>("30d");
  const [range, setRange] = useState<DateRange>(() => presetRange("30d"));
  const [draft, setDraft] = useState<DateRange>(range);
  const [rangeError, setRangeError] = useState<string | null>(null);

  const days = rangeDays(range);
  // Daily points up to ~3 months, monthly beyond (the API caps DAY at 366 points).
  const groupBy: GroupBy = days <= 92 ? "DAY" : "MONTH";
  const key = `${range.from}:${range.to}`;

  const summary = useAsync(`dash-sum:${key}`, () => dashboardApi.summary(range));
  const revenue = useAsync(`dash-rev:${key}:${groupBy}`, () => dashboardApi.revenue(range, groupBy));
  const top = useAsync(`dash-top:${key}`, () => dashboardApi.topProducts(range, 10));
  const byCat = useAsync(`dash-cat:${key}`, () => dashboardApi.revenueByCategory(range));

  function choose(p: Exclude<Preset, "custom">) {
    const r = presetRange(p);
    setPreset(p);
    setRange(r);
    setDraft(r);
    setRangeError(null);
  }

  function applyCustom(e: FormEvent) {
    e.preventDefault();
    if (!draft.from || !draft.to) return setRangeError("Chọn đủ ngày bắt đầu và kết thúc.");
    if (draft.from > draft.to) return setRangeError("Ngày bắt đầu phải trước ngày kết thúc.");
    if (rangeDays(draft) > MAX_RANGE_DAYS) return setRangeError("Khoảng thời gian tối đa 3 năm.");
    setRangeError(null);
    setPreset("custom");
    setRange(draft);
  }

  const s = summary.data;
  const prevLabel = `so với ${days} ngày trước đó`;

  return (
    <>
      <PageHeader title="Tổng quan" subtitle={`Số liệu kinh doanh · ${fmtRange(range)}`} />

      {/* Filters: one row above everything they control. */}
      <div className="mb-6 flex flex-wrap items-end gap-3 rounded-xl border border-border bg-surface p-3">
        <div className="flex flex-wrap gap-1" role="group" aria-label="Khoảng thời gian">
          {PRESETS.map((p) => (
            <button
              key={p.key}
              onClick={() => choose(p.key)}
              aria-pressed={preset === p.key}
              className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                preset === p.key ? "bg-primary text-primary-foreground" : "text-muted hover:bg-surface-muted hover:text-foreground"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <form onSubmit={applyCustom} className="flex flex-wrap items-center gap-2 sm:ml-auto">
          <input
            type="date"
            aria-label="Từ ngày"
            value={draft.from}
            max={draft.to || undefined}
            onChange={(e) => setDraft((d) => ({ ...d, from: e.target.value }))}
            className="h-10 rounded-lg border border-border bg-surface px-2 text-sm"
          />
          <span className="text-muted">→</span>
          <input
            type="date"
            aria-label="Đến ngày"
            value={draft.to}
            min={draft.from || undefined}
            onChange={(e) => setDraft((d) => ({ ...d, to: e.target.value }))}
            className="h-10 rounded-lg border border-border bg-surface px-2 text-sm"
          />
          <Button type="submit" variant="outline" className="!h-10 text-sm">
            Xem
          </Button>
        </form>
        {rangeError && <p className="w-full text-sm text-danger">{rangeError}</p>}
      </div>

      {summary.error && <Alert>{summary.error}</Alert>}

      {/* Needs attention now — independent of the date range. */}
      <div className="mb-4 grid gap-4 sm:grid-cols-2">
        <AttentionTile
          href="/admin/orders"
          label="Đơn chờ xử lý"
          value={s?.pendingOrders}
          hint="Đơn mới đang chờ xác nhận"
          tone={s && s.pendingOrders > 0 ? "warn" : "ok"}
        />
        <AttentionTile
          href="#low-stock"
          label="Sản phẩm sắp hết hàng"
          value={s?.lowStockProducts}
          hint="Còn ≤ 5 sản phẩm có thể bán"
          tone={s && s.lowStockProducts > 0 ? "danger" : "ok"}
        />
      </div>

      <div className={`grid gap-4 sm:grid-cols-2 xl:grid-cols-4 ${summary.loading && s ? "opacity-60" : ""}`}>
        <StatTile label="Doanh thu" metric={s?.revenue} format={formatPrice} prevLabel={prevLabel} hero />
        <StatTile label="Đơn hoàn tất" metric={s?.completedOrders} prevLabel={prevLabel} />
        <StatTile label="Giá trị trung bình / đơn" metric={s?.averageOrderValue} format={formatPrice} prevLabel={prevLabel} />
        <StatTile label="Khách hàng mới" metric={s?.newCustomers} prevLabel={prevLabel} />
      </div>
      <p className="mt-2 text-xs text-muted">
        Doanh thu tính theo đơn <b>hoàn thành</b> trong kỳ (theo ngày hoàn tất), đã trừ giảm giá và gồm phí vận chuyển.
        {s && s.refunds !== null && (
          <>
            {" "}
            Đã hoàn cho khách trong kỳ (đổi trả): <b>{formatPrice(s.refunds)}</b>.
          </>
        )}
      </p>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <RevenueCard
          className="xl:col-span-2"
          points={revenue.data}
          loading={revenue.loading}
          error={revenue.error}
          groupBy={groupBy}
          tooManyDays={groupBy === "DAY" && days > MAX_DAY_POINTS}
        />
        <Card title="Đơn đặt trong kỳ" subtitle={s ? `${s.ordersPlaced.current} đơn · trạng thái hiện tại` : undefined}>
          {s ? <OrdersByStatus counts={s.ordersByStatus} total={s.ordersPlaced.current} /> : <Skeleton rows={5} />}
          {s && (
            <div className="mt-4 border-t border-border pt-3 text-xs text-muted">
              <Delta metric={s.ordersPlaced} /> {prevLabel}
            </div>
          )}
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-5">
        <Card title="Sản phẩm bán chạy" subtitle="Theo số lượng bán, đơn hoàn thành" className="xl:col-span-3">
          {top.error ? (
            <Alert>{top.error}</Alert>
          ) : !top.data ? (
            <Skeleton rows={6} />
          ) : top.data.length === 0 ? (
            <Empty>Chưa bán được sản phẩm nào trong kỳ.</Empty>
          ) : (
            <table className={`w-full text-sm ${top.loading ? "opacity-60" : ""}`}>
              <thead className="text-left text-xs text-muted">
                <tr>
                  <th className="w-8 pb-2 font-medium">#</th>
                  <th className="pb-2 font-medium">Sản phẩm</th>
                  <th className="pb-2 text-right font-medium">Đã bán</th>
                  <th className="pb-2 text-right font-medium">Doanh thu</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {top.data.map((p, i) => (
                  <tr key={p.productId} className="border-t border-border">
                    <td className="py-2 text-muted">{i + 1}</td>
                    <td className="py-2 pr-2">
                      <Link href={`/admin/products/${p.productId}`} className="line-clamp-1 font-medium hover:text-primary">
                        {p.productName}
                      </Link>
                    </td>
                    <td className="py-2 text-right font-semibold">{p.quantitySold}</td>
                    <td className="whitespace-nowrap py-2 text-right">{formatPrice(p.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
        <Card title="Doanh thu theo danh mục" subtitle="Tiền hàng trước giảm giá, không gồm phí ship" className="xl:col-span-2">
          {byCat.error ? (
            <Alert>{byCat.error}</Alert>
          ) : !byCat.data ? (
            <Skeleton rows={5} />
          ) : byCat.data.length === 0 ? (
            <Empty>Chưa có doanh thu trong kỳ.</Empty>
          ) : (
            <div className={byCat.loading ? "opacity-60" : ""}>
              <CategoryBars data={byCat.data} />
            </div>
          )}
        </Card>
      </div>

      <LowStock />
    </>
  );
}

// ---- pieces ----------------------------------------------------------------

function Card({ title, subtitle, action, className = "", children }: { title: string; subtitle?: string; action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={`rounded-xl border border-border bg-surface p-5 ${className}`}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-semibold">{title}</h2>
          {subtitle && <p className="text-xs text-muted">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

const Skeleton = ({ rows }: { rows: number }) => (
  <div className="space-y-2">
    {Array.from({ length: rows }, (_, i) => (
      <div key={i} className="h-6 animate-pulse rounded bg-surface-muted" />
    ))}
  </div>
);

const Empty = ({ children }: { children: ReactNode }) => <p className="py-8 text-center text-sm text-muted">{children}</p>;

/** Signed change vs the previous period; green when up (all KPIs here are up-is-good). */
function Delta({ metric }: { metric: Metric }) {
  const pct = metric.changePercent;
  if (pct === null) {
    return metric.current > 0 ? (
      <span className="font-semibold text-foreground">Mới</span>
    ) : (
      <span className="font-semibold">—</span>
    );
  }
  if (pct === 0) return <span className="font-semibold">0%</span>;
  const up = pct > 0;
  return (
    <span className={`font-semibold ${up ? "text-success" : "text-danger"}`}>
      <span aria-hidden>{up ? "▲" : "▼"}</span>
      <span className="sr-only">{up ? "Tăng" : "Giảm"}</span> {Math.abs(pct).toLocaleString("vi-VN")}%
    </span>
  );
}

function StatTile({
  label,
  metric,
  format = (v: number) => v.toLocaleString("vi-VN"),
  prevLabel,
  hero,
}: {
  label: string;
  metric?: Metric;
  format?: (v: number) => string;
  prevLabel: string;
  hero?: boolean;
}) {
  return (
    <div className="rounded-xl border border-border bg-surface p-5">
      <p className="text-sm text-muted">{label}</p>
      {metric ? (
        <>
          <p className={`mt-1 font-bold tracking-tight ${hero ? "text-3xl" : "text-2xl"}`}>{format(metric.current)}</p>
          <p className="mt-1 text-xs text-muted">
            <Delta metric={metric} /> {prevLabel}
            {metric.previous !== null && <span className="block">Kỳ trước: {format(metric.previous)}</span>}
          </p>
        </>
      ) : (
        <div className="mt-2 space-y-2">
          <div className="h-8 w-32 animate-pulse rounded bg-surface-muted" />
          <div className="h-3 w-40 animate-pulse rounded bg-surface-muted" />
        </div>
      )}
    </div>
  );
}

function AttentionTile({
  href,
  label,
  value,
  hint,
  tone,
}: {
  href: string;
  label: string;
  value?: number;
  hint: string;
  tone: "ok" | "warn" | "danger";
}) {
  const icon = tone === "ok" ? "✓" : "!";
  const iconCls =
    tone === "ok" ? "bg-success/15 text-success" : tone === "warn" ? "bg-amber-500/15 text-amber-600 dark:text-amber-400" : "bg-danger/15 text-danger";
  return (
    <Link href={href} className="flex items-center gap-4 rounded-xl border border-border bg-surface p-4 transition hover:border-primary/40 hover:shadow-md">
      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full text-lg font-bold ${iconCls}`} aria-hidden>
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm text-muted">{label}</p>
        <p className="text-xs text-muted">{hint}</p>
      </div>
      <span className="text-2xl font-bold">
        {value ?? <span className="inline-block h-7 w-8 animate-pulse rounded bg-surface-muted align-middle" />}
      </span>
    </Link>
  );
}

function RevenueCard({
  points,
  loading,
  error,
  groupBy,
  tooManyDays,
  className,
}: {
  points?: RevenuePoint[];
  loading: boolean;
  error?: string;
  groupBy: GroupBy;
  tooManyDays: boolean;
  className?: string;
}) {
  const [measure, setMeasure] = useState<RevenueMeasure>("revenue");
  const [asTable, setAsTable] = useState(false);
  const total = points?.reduce((s, p) => s + p.revenue, 0) ?? 0;

  const seg = (active: boolean) =>
    `rounded-md px-2.5 py-1 text-xs font-medium transition ${active ? "bg-surface text-foreground shadow-sm" : "text-muted hover:text-foreground"}`;

  return (
    <Card
      className={className}
      title={measure === "revenue" ? "Doanh thu" : "Đơn hoàn tất"}
      subtitle={`Theo ${groupBy === "DAY" ? "ngày" : "tháng"}${points ? ` · tổng ${compactVnd(total)}` : ""}`}
      action={
        <div className="flex gap-2">
          {!asTable && (
            <div className="flex rounded-lg bg-surface-muted p-0.5" role="group" aria-label="Chỉ số">
              <button className={seg(measure === "revenue")} onClick={() => setMeasure("revenue")} aria-pressed={measure === "revenue"}>
                Doanh thu
              </button>
              <button className={seg(measure === "orders")} onClick={() => setMeasure("orders")} aria-pressed={measure === "orders"}>
                Số đơn
              </button>
            </div>
          )}
          <div className="flex rounded-lg bg-surface-muted p-0.5" role="group" aria-label="Kiểu hiển thị">
            <button className={seg(!asTable)} onClick={() => setAsTable(false)} aria-pressed={!asTable}>
              Biểu đồ
            </button>
            <button className={seg(asTable)} onClick={() => setAsTable(true)} aria-pressed={asTable}>
              Bảng
            </button>
          </div>
        </div>
      }
    >
      {tooManyDays ? (
        <Alert>Khoảng ngày quá dài để xem theo ngày.</Alert>
      ) : error ? (
        <Alert>{error}</Alert>
      ) : !points ? (
        <div className="grid h-[260px] place-items-center text-muted">
          <Spinner className="h-6 w-6" />
        </div>
      ) : (
        <div className={loading ? "opacity-60" : ""}>
          {asTable ? <RevenueTable points={points} groupBy={groupBy} /> : <RevenueChart points={points} groupBy={groupBy} measure={measure} />}
        </div>
      )}
    </Card>
  );
}

function OrdersByStatus({ counts, total }: { counts: Record<OrderStatus, number>; total: number }) {
  const statuses: OrderStatus[] = [...ORDER_FLOW, "CANCELLED"];
  return (
    <ul className="space-y-2.5">
      {statuses.map((st) => {
        const c = counts[st] ?? 0;
        const pct = total ? Math.round((c / total) * 100) : 0;
        return (
          <li key={st} className="flex items-center gap-3 text-sm">
            <span className={`w-28 shrink-0 rounded-full px-2.5 py-0.5 text-center text-xs font-semibold ${ORDER_STATUS[st].className}`}>
              {ORDER_STATUS[st].label}
            </span>
            <div className="h-2 flex-1 rounded-full bg-surface-muted">
              {c > 0 && <div className="h-2 rounded-full bg-chart-1" style={{ width: `${Math.max(2, pct)}%` }} />}
            </div>
            <span className="w-14 shrink-0 text-right tabular-nums">
              <b>{c}</b> <span className="text-xs text-muted">{pct}%</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

// ---- low stock -------------------------------------------------------------

const THRESHOLDS = [5, 10, 20];

function LowStock() {
  const [threshold, setThreshold] = useState(5);
  const [page, setPage] = useState(0);
  const { data, error, loading, reload } = useAsync(`low-stock:${threshold}:${page}`, () => dashboardApi.lowStock(threshold, page));
  const [importing, setImporting] = useState<LowStockProduct | null>(null);
  const notice = useNotice();

  return (
    <section id="low-stock" className="mt-6 scroll-mt-24 rounded-xl border border-border bg-surface p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-semibold">Sắp hết hàng</h2>
          <p className="text-xs text-muted">Sản phẩm đang bán có số lượng có thể bán (tồn − đang giữ) thấp, ít nhất lên đầu</p>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <span className="text-muted">Còn ≤</span>
          <select
            value={threshold}
            onChange={(e) => {
              setThreshold(Number(e.target.value));
              setPage(0);
            }}
            className="h-9 rounded-lg border border-border bg-surface px-2"
          >
            {THRESHOLDS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
      </div>
      {notice.node}
      {error ? (
        <Alert>{error}</Alert>
      ) : !data ? (
        <Skeleton rows={4} />
      ) : data.content.length === 0 ? (
        <Empty>Không có sản phẩm nào sắp hết hàng. 👍</Empty>
      ) : (
        <div className="overflow-x-auto">
          <table className={`w-full min-w-[560px] text-sm ${loading ? "opacity-60" : ""}`}>
            <thead className="text-left text-xs text-muted">
              <tr>
                <th className="pb-2 font-medium">Sản phẩm</th>
                <th className="pb-2 text-right font-medium">Tồn kho</th>
                <th className="pb-2 text-right font-medium">Đang giữ</th>
                <th className="pb-2 text-right font-medium">Có thể bán</th>
                <th className="pb-2" />
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {data.content.map((p) => (
                <tr key={p.productId} className="border-t border-border">
                  <td className="py-2 pr-2">
                    <Link href={`/admin/products/${p.productId}`} className="line-clamp-1 font-medium hover:text-primary">
                      {p.productName}
                    </Link>
                  </td>
                  <td className="py-2 text-right">{p.quantity}</td>
                  <td className="py-2 text-right text-muted">{p.reserved}</td>
                  <td className="py-2 text-right">
                    <span
                      className={`inline-flex min-w-8 justify-center rounded-full px-2 py-0.5 text-xs font-bold ${
                        p.available <= 0 ? "bg-danger/15 text-danger" : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                      }`}
                    >
                      {p.available <= 0 ? `Hết · ${p.available}` : p.available}
                    </span>
                  </td>
                  <td className="py-2 text-right">
                    <button
                      onClick={() => setImporting(p)}
                      className="rounded-md bg-primary/10 px-2.5 py-1.5 text-xs font-semibold text-primary hover:bg-primary/20"
                    >
                      + Nhập kho
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="mt-4">
        <Pagination page={page} totalPages={data?.totalPages ?? 0} onChange={setPage} />
      </div>

      <Modal open={importing !== null} title={`Nhập kho · ${importing?.productName ?? ""}`} onClose={() => setImporting(null)}>
        {importing && (
          <ImportForm
            product={importing}
            onDone={(qty) => {
              notice.show("success", `Đã nhập ${qty} “${importing.productName}”.`);
              setImporting(null);
              reload();
            }}
          />
        )}
      </Modal>
    </section>
  );
}

function ImportForm({ product, onDone }: { product: LowStockProduct; onDone: (qty: number) => void }) {
  const [qty, setQty] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const n = Number(qty);
    if (!Number.isInteger(n) || n <= 0) return setError("Số lượng phải là số nguyên lớn hơn 0.");
    if (note.length > 255) return setError("Ghi chú tối đa 255 ký tự.");
    setSaving(true);
    setError(null);
    try {
      await inventoryApi.import(product.productId, n, note.trim() || undefined);
      onDone(n);
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <p className="text-sm text-muted">
        Hiện tồn <b className="text-foreground">{product.quantity}</b>, đang giữ <b className="text-foreground">{product.reserved}</b>, có thể bán{" "}
        <b className="text-foreground">{product.available}</b>.
      </p>
      {error && <Alert>{error}</Alert>}
      <Field label="Số lượng nhập" name="quantity" inputMode="numeric" required autoFocus value={qty} onChange={(e) => setQty(e.target.value)} />
      <Field label="Ghi chú" name="note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="vd: Nhập lô tháng 12" />
      <div className="flex justify-end">
        <Button type="submit" loading={saving}>
          Nhập kho
        </Button>
      </div>
    </form>
  );
}
