import { api } from "./api";
import { qs } from "./catalog";
import type { OrderStatus } from "./shop";
import type { Page } from "./types";

// ---- types -----------------------------------------------------------------

export interface Metric {
  current: number;
  previous: number | null;
  /** Null when the previous period was 0 — show "Mới" instead of a percentage. */
  changePercent: number | null;
}

export interface DashboardSummary {
  revenue: Metric;
  completedOrders: Metric;
  averageOrderValue: Metric;
  ordersPlaced: Metric;
  newCustomers: Metric;
  ordersByStatus: Record<OrderStatus, number>;
  pendingOrders: number;
  lowStockProducts: number;
  /** Money given back in the period (return requests). Null on servers without it. */
  refunds: number | null;
}

export type GroupBy = "DAY" | "MONTH";

export interface RevenuePoint {
  period: string;
  start: string;
  orders: number;
  revenue: number;
}

export interface TopProduct {
  productId: number;
  productName: string;
  quantitySold: number;
  revenue: number;
}

export interface CategoryRevenue {
  categoryId: number;
  categoryName: string;
  quantitySold: number;
  revenue: number;
}

export interface LowStockProduct {
  productId: number;
  productName: string;
  slug?: string;
  quantity: number;
  reserved: number;
  available: number;
}

export interface DateRange {
  from: string; // YYYY-MM-DD
  to: string;
}

// ---- normalizers (no live sample yet; accept number or Metric) -------------

/* eslint-disable @typescript-eslint/no-explicit-any */
const n = (v: any) => (v === null || v === undefined || v === "" ? 0 : Number(v));
const nn = (v: any) => (v === null || v === undefined || v === "" ? null : Number(v));

function metric(v: any): Metric {
  if (v !== null && typeof v === "object") {
    return { current: n(v.current ?? v.value), previous: nn(v.previous), changePercent: nn(v.changePercent) };
  }
  return { current: n(v), previous: null, changePercent: null };
}

const STATUSES: OrderStatus[] = ["NEW", "CONFIRMED", "SHIPPING", "COMPLETED", "CANCELLED"];

function normalizeSummary(s: any): DashboardSummary {
  const byStatus = s?.ordersByStatus ?? {};
  return {
    revenue: metric(s?.revenue),
    completedOrders: metric(s?.completedOrders),
    averageOrderValue: metric(s?.averageOrderValue),
    ordersPlaced: metric(s?.ordersPlaced),
    newCustomers: metric(s?.newCustomers),
    ordersByStatus: Object.fromEntries(STATUSES.map((k) => [k, n(byStatus[k])])) as Record<OrderStatus, number>,
    pendingOrders: n(s?.pendingOrders?.current ?? s?.pendingOrders),
    lowStockProducts: n(s?.lowStockProducts?.current ?? s?.lowStockProducts),
    refunds: nn(s?.refunds?.current ?? (typeof s?.refunds === "object" ? null : s?.refunds)),
  };
}

const point = (p: any): RevenuePoint => ({
  period: String(p.period ?? p.start ?? ""),
  start: String(p.start ?? p.period ?? ""),
  orders: n(p.orders ?? p.orderCount),
  revenue: n(p.revenue),
});
/* eslint-enable @typescript-eslint/no-explicit-any */

// ---- api -------------------------------------------------------------------

const get = <T>(path: string) => api<T>(`/admin/dashboard${path}`, { auth: true });

export const dashboardApi = {
  summary: async (r: DateRange) => normalizeSummary(await get<unknown>(`/summary${qs({ ...r })}`)),
  revenue: async (r: DateRange, groupBy: GroupBy) =>
    ((await get<unknown[]>(`/revenue${qs({ ...r, groupBy })}`)) ?? []).map(point),
  topProducts: async (r: DateRange, limit = 10) =>
    ((await get<TopProduct[]>(`/top-products${qs({ ...r, limit })}`)) ?? []).map((p) => ({
      ...p,
      quantitySold: n(p.quantitySold),
      revenue: n(p.revenue),
    })),
  revenueByCategory: async (r: DateRange) =>
    ((await get<CategoryRevenue[]>(`/revenue-by-category${qs({ ...r })}`)) ?? []).map((c) => ({
      ...c,
      quantitySold: n(c.quantitySold),
      revenue: n(c.revenue),
    })),
  lowStock: (threshold: number, page: number, size = 10) =>
    get<Page<LowStockProduct>>(`/low-stock${qs({ threshold, page, size })}`),
};

// ---- dates & formatting ----------------------------------------------------

const pad = (x: number) => String(x).padStart(2, "0");
export const toIsoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function daysAgo(days: number, from = new Date()): Date {
  const d = new Date(from);
  d.setDate(d.getDate() - days);
  return d;
}

/** Inclusive day count of a range. */
export function rangeDays(r: DateRange): number {
  const a = new Date(`${r.from}T00:00:00`).getTime();
  const b = new Date(`${r.to}T00:00:00`).getTime();
  return Math.round((b - a) / 86_400_000) + 1;
}

export const MAX_DAY_POINTS = 366;
export const MAX_RANGE_DAYS = 1098;

/** Compact VND for axes and tiles: 950.000 / 12,9 tr / 1,2 tỷ. */
export function compactVnd(v: number): string {
  const abs = Math.abs(v);
  const fmt = (x: number) => x.toLocaleString("vi-VN", { maximumFractionDigits: x < 10 ? 1 : 0 });
  if (abs >= 1e9) return `${fmt(v / 1e9)} tỷ`;
  if (abs >= 1e6) return `${fmt(v / 1e6)} tr`;
  if (abs >= 1e3) return `${fmt(v / 1e3)}k`;
  return v.toLocaleString("vi-VN");
}

/** "2026-11-28" → "28/11", "2026-11" → "T11/2026". */
export function periodLabel(period: string, groupBy: GroupBy, withYear = false): string {
  const [y, m, d] = period.split("-");
  if (groupBy === "MONTH" || !d) return `T${Number(m)}/${y}`;
  return withYear ? `${d}/${m}/${y}` : `${d}/${m}`;
}

/** Clean axis ticks from 0 to ≥ max. */
export function niceTicks(max: number, count = 4): number[] {
  if (max <= 0) return [0, 1];
  const raw = max / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  const ticks: number[] = [];
  for (let t = 0; t <= max + step * 0.001; t += step) ticks.push(t);
  if (ticks[ticks.length - 1] < max) ticks.push(ticks[ticks.length - 1] + step);
  return ticks;
}
