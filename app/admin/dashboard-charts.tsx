"use client";

import { useCallback, useState } from "react";
import type { KeyboardEvent } from "react";
import { formatPrice } from "@/lib/catalog";
import { compactVnd, niceTicks, periodLabel } from "@/lib/dashboard";
import type { CategoryRevenue, GroupBy, RevenuePoint } from "@/lib/dashboard";

/** Width of an element, tracked with ResizeObserver. */
function useWidth() {
  const [width, setWidth] = useState(0);
  const ref = useCallback((el: HTMLElement | null) => {
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

/** Column with a 4px rounded data end and a square baseline. */
function columnPath(x: number, y: number, w: number, h: number) {
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

export type RevenueMeasure = "revenue" | "orders";

const HEIGHT = 260;
const M = { top: 22, right: 8, bottom: 28, left: 56 };

export function RevenueChart({
  points,
  groupBy,
  measure,
}: {
  points: RevenuePoint[];
  groupBy: GroupBy;
  measure: RevenueMeasure;
}) {
  const [ref, width] = useWidth();
  const [active, setActive] = useState<number | null>(null);

  const values = points.map((p) => (measure === "revenue" ? p.revenue : p.orders));
  const max = Math.max(0, ...values);
  const ticks = measure === "orders" && max < 4 ? [0, 1, 2, 3, 4] : niceTicks(max);
  const top = ticks[ticks.length - 1] || 1;
  const fmtTick = (v: number) => (measure === "revenue" ? compactVnd(v) : v.toLocaleString("vi-VN"));

  const innerW = Math.max(0, width - M.left - M.right);
  const innerH = HEIGHT - M.top - M.bottom;
  const band = points.length ? innerW / points.length : 0;
  // Cap at 24px; touching bars keep a 2px surface gap.
  const barW = Math.max(1, Math.min(24, band * 0.7, band - 2));
  const y = (v: number) => M.top + innerH - (v / top) * innerH;

  const labelEvery = Math.max(1, Math.ceil(points.length / Math.max(1, Math.floor(innerW / 64))));
  const peak = max > 0 ? values.indexOf(max) : -1;

  function onKey(e: KeyboardEvent) {
    if (!points.length) return;
    if (e.key === "ArrowRight") setActive((i) => Math.min(points.length - 1, (i ?? -1) + 1));
    else if (e.key === "ArrowLeft") setActive((i) => Math.max(0, (i ?? points.length) - 1));
    else if (e.key === "Escape") setActive(null);
    else return;
    e.preventDefault();
  }

  const a = active !== null ? points[active] : null;
  const ax = active !== null ? M.left + band * active + band / 2 : 0;

  return (
    <div
      ref={ref}
      className="relative outline-none focus-visible:ring-2 focus-visible:ring-chart-1/40"
      tabIndex={0}
      role="img"
      aria-label={`Biểu đồ ${measure === "revenue" ? "doanh thu" : "số đơn hoàn tất"} theo ${groupBy === "DAY" ? "ngày" : "tháng"}. Dùng phím mũi tên để xem từng cột.`}
      onKeyDown={onKey}
      onMouseLeave={() => setActive(null)}
      onBlur={() => setActive(null)}
    >
      {width > 0 && (
        <svg width={width} height={HEIGHT} className="block select-none">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={M.left} x2={width - M.right} y1={y(t)} y2={y(t)} className="stroke-chart-grid" strokeWidth={1} />
              <text x={M.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-muted text-[11px] tabular-nums">
                {fmtTick(t)}
              </text>
            </g>
          ))}

          {points.map((p, i) => {
            const v = values[i];
            const cx = M.left + band * i + band / 2;
            const h = (v / top) * innerH;
            return (
              <g key={p.period}>
                {active === i && <rect x={M.left + band * i} y={M.top} width={band} height={innerH} className="fill-surface-muted" />}
                {h > 0 && <path d={columnPath(cx - barW / 2, y(v), barW, h)} className="fill-chart-1" />}
                {i % labelEvery === 0 && (
                  <text x={cx} y={HEIGHT - 8} textAnchor="middle" className="fill-muted text-[11px] tabular-nums">
                    {periodLabel(p.period, groupBy)}
                  </text>
                )}
                {/* Hit target spans the whole band, larger than the mark. */}
                <rect
                  x={M.left + band * i}
                  y={M.top}
                  width={band}
                  height={innerH}
                  fill="transparent"
                  onMouseEnter={() => setActive(i)}
                />
              </g>
            );
          })}

          {/* Selective direct label: the peak only. */}
          {peak >= 0 && active === null && (
            <text
              x={M.left + band * peak + band / 2}
              y={y(max) - 6}
              textAnchor={peak < points.length * 0.15 ? "start" : peak > points.length * 0.85 ? "end" : "middle"}
              className="fill-foreground text-[11px] font-semibold tabular-nums"
            >
              {fmtTick(max)}
            </text>
          )}
          <line x1={M.left} x2={width - M.right} y1={M.top + innerH} y2={M.top + innerH} className="stroke-border" strokeWidth={1} />
        </svg>
      )}

      {a && (
        <div
          className="pointer-events-none absolute top-1 z-10 min-w-40 rounded-lg border border-border bg-surface px-3 py-2 text-xs shadow-lg"
          style={{
            left: Math.min(Math.max(ax, 80), width - 80),
            transform: "translateX(-50%)",
          }}
        >
          <p className="mb-1 font-semibold">{periodLabel(a.period, groupBy, true)}</p>
          <p className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-muted">
              <span className="h-2 w-2 rounded-sm bg-chart-1" /> Doanh thu
            </span>
            <span className="font-semibold tabular-nums">{formatPrice(a.revenue)}</span>
          </p>
          <p className="flex items-center justify-between gap-4">
            <span className="text-muted">Đơn hoàn tất</span>
            <span className="font-semibold tabular-nums">{a.orders}</span>
          </p>
        </div>
      )}
    </div>
  );
}

export function RevenueTable({ points, groupBy }: { points: RevenuePoint[]; groupBy: GroupBy }) {
  return (
    <div className="max-h-[260px] overflow-auto">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-surface text-left text-xs text-muted">
          <tr>
            <th className="py-2 font-medium">{groupBy === "DAY" ? "Ngày" : "Tháng"}</th>
            <th className="py-2 text-right font-medium">Đơn hoàn tất</th>
            <th className="py-2 text-right font-medium">Doanh thu</th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {points.map((p) => (
            <tr key={p.period} className="border-t border-border">
              <td className="py-1.5">{periodLabel(p.period, groupBy, true)}</td>
              <td className="py-1.5 text-right">{p.orders}</td>
              <td className="py-1.5 text-right">{formatPrice(p.revenue)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const MAX_CATEGORY_ROWS = 7;

/** Horizontal bars, sorted, one hue; overflow folds into "Khác". */
export function CategoryBars({ data }: { data: CategoryRevenue[] }) {
  const sorted = [...data].sort((a, b) => b.revenue - a.revenue);
  const rows =
    sorted.length > MAX_CATEGORY_ROWS + 1
      ? [
          ...sorted.slice(0, MAX_CATEGORY_ROWS),
          sorted.slice(MAX_CATEGORY_ROWS).reduce(
            (acc, c) => ({ ...acc, quantitySold: acc.quantitySold + c.quantitySold, revenue: acc.revenue + c.revenue }),
            { categoryId: -1, categoryName: `Khác (${sorted.length - MAX_CATEGORY_ROWS} danh mục)`, quantitySold: 0, revenue: 0 },
          ),
        ]
      : sorted;
  const max = Math.max(1, ...rows.map((r) => r.revenue));
  const total = rows.reduce((s, r) => s + r.revenue, 0);

  return (
    <ul className="space-y-3">
      {rows.map((c) => {
        const share = total ? Math.round((c.revenue / total) * 100) : 0;
        return (
          <li
            key={c.categoryId}
            title={`${c.categoryName}: ${formatPrice(c.revenue)} · ${c.quantitySold} sản phẩm · ${share}%`}
          >
            <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
              <span className="truncate">{c.categoryName}</span>
              <span className="shrink-0 text-xs text-muted tabular-nums">
                {c.quantitySold} sp · {share}%
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-3 flex-1">
                <div
                  className={`h-3 rounded-r ${c.categoryId === -1 ? "bg-muted/50" : "bg-chart-1"}`}
                  style={{ width: `${Math.max(1, (c.revenue / max) * 100)}%` }}
                />
              </div>
              <span className="w-20 shrink-0 text-right text-xs font-semibold tabular-nums">{compactVnd(c.revenue)}</span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
