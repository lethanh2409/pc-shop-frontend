import { api } from "./api";
import { normalizeProduct, qs } from "./catalog";
import type { Product } from "./catalog";
import { normalizeCart } from "./shop";
import type { Page } from "./types";

// ---- slots -----------------------------------------------------------------

export type Slot = "CPU" | "MAINBOARD" | "RAM" | "GPU" | "STORAGE" | "PSU" | "CASE" | "COOLER";

export interface SlotMeta {
  slot: Slot;
  label: string;
  required: boolean;
  /** Distinct products allowed in the slot. */
  maxProducts: number;
  /** Max quantity per product. */
  maxQty: number;
  icon: string;
}

export const SLOTS: SlotMeta[] = [
  { slot: "CPU", label: "Bộ vi xử lý (CPU)", required: true, maxProducts: 1, maxQty: 1, icon: "M7 7h10v10H7zM9.5 9.5h5v5h-5zM9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4" },
  { slot: "MAINBOARD", label: "Bo mạch chủ", required: true, maxProducts: 1, maxQty: 1, icon: "M4 4h16v16H4zM8 8h4v4H8zM15 8h2M15 11h2M8 15h9" },
  { slot: "RAM", label: "RAM", required: true, maxProducts: 4, maxQty: 4, icon: "M3 8h18v8H3zM6 16v3M10 16v3M14 16v3M18 16v3M7 11h2M11 11h2M15 11h2" },
  { slot: "GPU", label: "Card đồ hoạ (VGA)", required: false, maxProducts: 1, maxQty: 1, icon: "M2 7h20v10H2zM8 12a2 2 0 1 0 0-.01M16 12a2 2 0 1 0 0-.01M4 17v2" },
  { slot: "STORAGE", label: "Ổ cứng (SSD/HDD)", required: true, maxProducts: 4, maxQty: 4, icon: "M4 5h16v14H4zM8 15h.01M12 15h4" },
  { slot: "PSU", label: "Nguồn (PSU)", required: true, maxProducts: 1, maxQty: 1, icon: "M3 6h18v12H3zM12 12a3 3 0 1 0 0-.01M17 9h1M17 15h1" },
  { slot: "CASE", label: "Vỏ case", required: true, maxProducts: 1, maxQty: 1, icon: "M7 2h10v20H7zM10 6h4M10 9h4M12 17a1 1 0 1 0 0-.01" },
  { slot: "COOLER", label: "Tản nhiệt", required: false, maxProducts: 1, maxQty: 1, icon: "M12 12m-8 0a8 8 0 1 0 16 0a8 8 0 1 0-16 0M12 12l4-5M12 12l-5-3M12 12l1 6" },
];

export const SLOT_META = Object.fromEntries(SLOTS.map((s) => [s.slot, s])) as Record<Slot, SlotMeta>;

export const isSlot = (s: unknown): s is Slot => typeof s === "string" && s in SLOT_META;

// ---- types -----------------------------------------------------------------

export type CompatStatus = "COMPATIBLE" | "INCOMPATIBLE" | "UNKNOWN";

export interface CompatIssue {
  code: string;
  severity: string;
  message: string;
  productIds: number[];
}

export interface Compatibility {
  status: CompatStatus;
  complete: boolean;
  missingSlots: Slot[];
  estimatedPowerWatts: number | null;
  issues: CompatIssue[];
}

export interface BuildItem {
  productId: number;
  slot: Slot | null;
  quantity: number;
  productName: string;
  slug?: string;
  thumbnail?: string | null;
  unitPrice: number;
  lineTotal: number;
  status?: string;
}

export interface Build {
  id: number;
  name: string;
  status?: string;
  items: BuildItem[];
  totalPrice: number;
  compatibility: Compatibility | null;
  compatibilityStatus?: CompatStatus;
  itemCount?: number;
  updatedAt?: string;
}

export interface Candidate {
  product: Product;
  compatibility: CompatStatus;
  warnings: string[];
}

// ---- normalizers -----------------------------------------------------------
// Postman has no sample responses; accept the usual Spring DTO variants.

/* eslint-disable @typescript-eslint/no-explicit-any */
const num = (v: any): number | undefined => (v === null || v === undefined || v === "" ? undefined : Number(v));

export function normalizeIssue(i: any): CompatIssue {
  return {
    code: i.code ?? "",
    severity: String(i.severity ?? "ERROR").toUpperCase(),
    message: i.message ?? "",
    productIds: (i.productIds ?? []).map(Number),
  };
}

export function normalizeCompatibility(c: any): Compatibility | null {
  if (!c) return null;
  return {
    status: c.status ?? "UNKNOWN",
    complete: !!c.complete,
    missingSlots: (c.missingSlots ?? []).filter(isSlot),
    estimatedPowerWatts: num(c.estimatedPowerWatts) ?? null,
    issues: (c.issues ?? []).map(normalizeIssue),
  };
}

function normalizeItem(i: any): BuildItem {
  const p = i.product ?? {};
  const unitPrice = num(i.unitPrice ?? i.currentPrice ?? i.finalPrice ?? i.price ?? p.finalPrice ?? p.discountPrice ?? p.price) ?? 0;
  const quantity = num(i.quantity) ?? 1;
  const slot = i.slot ?? i.componentSlot ?? p.componentSlot ?? p.category?.componentSlot;
  return {
    productId: num(i.productId ?? p.id)!,
    slot: isSlot(slot) ? slot : null,
    quantity,
    productName: i.productName ?? p.productName ?? "",
    slug: i.slug ?? i.productSlug ?? p.slug,
    thumbnail: i.thumbnail ?? i.productThumbnail ?? p.thumbnail ?? null,
    unitPrice,
    lineTotal: num(i.lineTotal ?? i.subtotal ?? i.totalPrice) ?? unitPrice * quantity,
    status: i.productStatus ?? p.status ?? i.status,
  };
}

export function normalizeBuild(b: any): Build {
  const items: BuildItem[] = (b.items ?? b.components ?? []).map(normalizeItem);
  return {
    id: b.id,
    name: b.name ?? "",
    status: b.status,
    items,
    totalPrice: num(b.totalPrice ?? b.total) ?? items.reduce((s, i) => s + i.lineTotal, 0),
    compatibility: normalizeCompatibility(b.compatibility),
    compatibilityStatus: b.compatibilityStatus ?? b.compatibility?.status,
    itemCount: num(b.itemCount ?? b.totalItems) ?? (items.length || undefined),
    updatedAt: b.updatedAt,
  };
}

function normalizeCandidate(c: any): Candidate {
  return {
    product: normalizeProduct(c.product ?? c),
    compatibility: c.compatibility ?? "COMPATIBLE",
    warnings: (c.warnings ?? []).map((w: any) => (typeof w === "string" ? w : (w?.message ?? ""))).filter(Boolean),
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

// ---- api -------------------------------------------------------------------

export interface CheckResult {
  items: BuildItem[];
  totalPrice: number;
  compatibility: Compatibility | null;
}

export const buildApi = {
  check: async (items: { productId: number; quantity: number }[]): Promise<CheckResult> => {
    const r = normalizeBuild(await api<unknown>("/builds/check", { method: "POST", body: { items } }));
    return { items: r.items, totalPrice: r.totalPrice, compatibility: r.compatibility };
  },
  mine: async (page: number, size = 20) => {
    const p = await api<Page<unknown>>(`/builds${qs({ page, size, sort: "updatedAt,desc" })}`, { auth: true });
    return { ...p, content: p.content.map(normalizeBuild) } as Page<Build>;
  },
  get: async (id: number | string) => normalizeBuild(await api<unknown>(`/builds/${id}`, { auth: true })),
  create: async (name: string) => normalizeBuild(await api<unknown>("/builds", { method: "POST", body: { name }, auth: true })),
  rename: (id: number, name: string) => api<unknown>(`/builds/${id}`, { method: "PATCH", body: { name }, auth: true }),
  putItem: (id: number, productId: number, quantity: number) =>
    api<unknown>(`/builds/${id}/items/${productId}`, { method: "PUT", body: { quantity }, auth: true }),
  removeItem: (id: number, productId: number) =>
    api<unknown>(`/builds/${id}/items/${productId}`, { method: "DELETE", auth: true }),
  candidates: async (id: number, slot: Slot, page: number, size = 12) => {
    const p = await api<Page<unknown>>(`/builds/${id}/candidates${qs({ slot, page, size })}`, { auth: true });
    return { ...p, content: p.content.map(normalizeCandidate) } as Page<Candidate>;
  },
  addToCart: async (id: number) =>
    normalizeCart(await api<unknown>(`/builds/${id}/add-to-cart`, { method: "POST", auth: true })),
  remove: (id: number) => api<void>(`/builds/${id}`, { method: "DELETE", auth: true }),
  /** Public: a full compatible build for a budget and a use case. Nothing is saved. */
  recommend: async (budget: number, useCase: UseCase): Promise<Recommendation> => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const r = await api<any>("/builds/recommend", { method: "POST", body: { budget, useCase } });
    const b = normalizeBuild(r);
    return {
      useCase: r.useCase ?? useCase,
      budget: Number(r.budget ?? budget),
      items: b.items,
      totalPrice: b.totalPrice,
      remainingBudget: Number(r.remainingBudget ?? Math.max(0, budget - b.totalPrice)),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      allocations: (r.allocations ?? []).filter((a: any) => isSlot(a.slot)).map((a: any) => ({
        slot: a.slot as Slot,
        target: Number(a.target ?? 0),
        spent: Number(a.spent ?? 0),
      })),
      compatibility: b.compatibility,
    };
  },
};

// ---- recommendation ---------------------------------------------------------

export type UseCase = "GAMING" | "OFFICE" | "WORKSTATION";

export const USE_CASES: { value: UseCase; label: string; hint: string }[] = [
  { value: "GAMING", label: "Chơi game", hint: "Dồn ngân sách cho card đồ hoạ, sau đó tới CPU" },
  { value: "OFFICE", label: "Văn phòng, học tập", hint: "Không cần VGA rời, ưu tiên SSD và RAM" },
  { value: "WORKSTATION", label: "Đồ hoạ, dựng phim", hint: "CPU nhiều nhân, RAM từ 32 GB, có VGA" },
];

export interface SlotAllocation {
  slot: Slot;
  /** The slot's share of the budget. */
  target: number;
  /** Price of the part chosen for the slot. */
  spent: number;
}

export interface Recommendation {
  useCase: UseCase;
  budget: number;
  items: BuildItem[];
  totalPrice: number;
  remainingBudget: number;
  allocations: SlotAllocation[];
  compatibility: Compatibility | null;
}

// ---- guest draft (localStorage) -------------------------------------------

export interface DraftItem {
  productId: number;
  quantity: number;
  slot: Slot;
  productName: string;
  slug?: string;
  thumbnail?: string | null;
  price: number;
}

export interface Draft {
  name: string;
  items: DraftItem[];
}

const DRAFT_KEY = "pcshop.buildDraft";

export const draftStore = {
  read(): Draft {
    try {
      const d = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "null");
      if (d && Array.isArray(d.items)) return { name: String(d.name ?? ""), items: d.items.filter((i: DraftItem) => isSlot(i.slot)) };
    } catch {}
    return { name: "", items: [] };
  },
  write(d: Draft) {
    try {
      if (d.items.length) localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
      else localStorage.removeItem(DRAFT_KEY);
    } catch {}
  },
  clear() {
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {}
  },
};

/** Apply the backend's slot rules to a local draft (replace single slots, cap counts). */
export function putDraftItem(items: DraftItem[], item: DraftItem): DraftItem[] {
  const meta = SLOT_META[item.slot];
  const existing = items.find((i) => i.productId === item.productId);
  if (existing) {
    return items.map((i) => (i.productId === item.productId ? { ...i, quantity: Math.min(meta.maxQty, item.quantity) } : i));
  }
  let next = items;
  const inSlot = items.filter((i) => i.slot === item.slot);
  if (meta.maxProducts === 1) next = items.filter((i) => i.slot !== item.slot);
  else if (inSlot.length >= meta.maxProducts) throw new Error(`Tối đa ${meta.maxProducts} sản phẩm cho ${meta.label}`);
  return [...next, { ...item, quantity: Math.min(meta.maxQty, item.quantity) }];
}

// ---- compatibility rules (admin) ------------------------------------------

export type RuleOperator = "EQUAL" | "GTE" | "LTE" | "CONTAINS";

export const OPERATORS: { value: RuleOperator; label: string; symbol: string; hint: string }[] = [
  { value: "EQUAL", label: "Bằng", symbol: "=", hint: "Hai giá trị phải giống nhau (vd: socket CPU = socket mainboard)" },
  { value: "GTE", label: "Lớn hơn hoặc bằng", symbol: "≥", hint: "Chỉ dùng cho thông số kiểu Số (vd: độ dài GPU tối đa của case ≥ độ dài GPU)" },
  { value: "LTE", label: "Nhỏ hơn hoặc bằng", symbol: "≤", hint: "Chỉ dùng cho thông số kiểu Số" },
  { value: "CONTAINS", label: "Chứa", symbol: "∋", hint: "Nguồn là danh sách, vd: “ATX, mATX, ITX” chứa form factor mainboard" },
];

export interface RuleSide {
  specId: number;
  specKey: string;
  unit?: string | null;
  categoryId?: number;
  categoryName?: string;
  slot: Slot | null;
}

export interface CompatRule {
  id: number;
  operator: RuleOperator;
  note?: string | null;
  source: RuleSide;
  target: RuleSide;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function normalizeSide(s: any, flat: any, prefix: "source" | "target"): RuleSide {
  s = s ?? {};
  const slot = s.slot ?? s.componentSlot ?? s.category?.componentSlot ?? flat[`${prefix}Slot`];
  return {
    specId: Number(s.templateId ?? s.specTemplateId ?? s.specId ?? s.id ?? flat[`${prefix}SpecId`]),
    specKey: s.specKey ?? s.key ?? flat[`${prefix}SpecKey`] ?? "",
    unit: s.unit ?? null,
    categoryId: num(s.categoryId ?? s.category?.id ?? flat[`${prefix}CategoryId`]),
    categoryName: s.categoryName ?? s.category?.categoryName ?? flat[`${prefix}CategoryName`],
    slot: isSlot(slot) ? slot : null,
  };
}

function normalizeRule(r: any): CompatRule {
  return {
    id: r.id,
    operator: r.operator,
    note: r.note ?? null,
    source: normalizeSide(r.source ?? r.sourceSpec, r, "source"),
    target: normalizeSide(r.target ?? r.targetSpec, r, "target"),
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export const ruleApi = {
  list: async () => (await api<unknown[]>("/admin/compatibility-rules", { auth: true })).map(normalizeRule),
  create: (body: { sourceSpecId: number; targetSpecId: number; operator: RuleOperator; note?: string }) =>
    api<unknown>("/admin/compatibility-rules", { method: "POST", body, auth: true }),
  update: (id: number, body: { operator?: RuleOperator; note?: string }) =>
    api<unknown>(`/admin/compatibility-rules/${id}`, { method: "PATCH", body, auth: true }),
  remove: (id: number) => api<void>(`/admin/compatibility-rules/${id}`, { method: "DELETE", auth: true }),
};
