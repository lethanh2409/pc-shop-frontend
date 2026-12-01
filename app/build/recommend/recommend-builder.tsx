"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { FormEvent } from "react";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { buildApi, draftStore, SLOT_META, USE_CASES } from "@/lib/builder";
import type { DraftItem, Recommendation, UseCase } from "@/lib/builder";
import { formatPrice } from "@/lib/catalog";
import { Alert, Button, RemoteImage } from "@/components/ui";
import { BuilderIntro } from "../build-home";
import { CompatBadge } from "../my-builds";

/** Same bounds as PcBuildRecommendRequest on the backend, in millions of VND. */
const MIN_MILLIONS = 3;
const MAX_MILLIONS = 500;
const PRESETS = [15, 20, 25, 30, 40, 60];

const labelOfUseCase = (u: UseCase) => USE_CASES.find((c) => c.value === u)?.label ?? u;

/**
 * The backend answers 409 "Budget too low for a GAMING build: the cheapest compatible build
 * costs 16,930,000 VND" when nothing fits; show it in Vietnamese with the amount.
 */
function friendlyError(err: unknown, useCase: UseCase): string {
  const message = (err as Error).message ?? "";
  const min = /costs ([\d,]+) VND/.exec(message)?.[1];
  if (err instanceof ApiError && err.status === 409) {
    return min
      ? `Ngân sách chưa đủ cho nhu cầu “${labelOfUseCase(useCase)}”. Cấu hình tương thích rẻ nhất hiện có giá khoảng ${formatPrice(Number(min.replace(/,/g, "")))}.`
      : "Hiện cửa hàng chưa đủ linh kiện để ráp một bộ tương thích cho nhu cầu này.";
  }
  return message || "Không gợi ý được cấu hình, vui lòng thử lại.";
}

export function RecommendBuilder() {
  const router = useRouter();
  const { status } = useAuth();
  const [millions, setMillions] = useState("25");
  const [useCase, setUseCase] = useState<UseCase>("GAMING");
  const [result, setResult] = useState<Recommendation | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);

  const budget = Math.round(Number(millions.replace(",", ".")) * 1_000_000);
  const budgetError =
    !Number.isFinite(budget) || budget < MIN_MILLIONS * 1_000_000 || budget > MAX_MILLIONS * 1_000_000
      ? `Ngân sách từ ${MIN_MILLIONS} đến ${MAX_MILLIONS} triệu`
      : null;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (budgetError) return;
    setLoading(true);
    setError(null);
    try {
      setResult(await buildApi.recommend(budget, useCase));
    } catch (err) {
      setResult(null);
      setError(friendlyError(err, useCase));
    } finally {
      setLoading(false);
    }
  }

  /** Logged in: save it as a build. Guest: load it into the local draft. Then open the builder. */
  async function apply(r: Recommendation) {
    const name = `Gợi ý ${labelOfUseCase(r.useCase).toLowerCase()} ${Math.round(r.budget / 1_000_000)} triệu`;
    setApplying(true);
    setError(null);
    try {
      if (status === "authenticated") {
        const build = await buildApi.create(name);
        for (const it of r.items) await buildApi.putItem(build.id, it.productId, it.quantity);
        router.push(`/build/${build.id}`);
      } else {
        if (draftStore.read().items.length && !confirm("Thay cấu hình nháp hiện tại bằng cấu hình gợi ý?")) {
          setApplying(false);
          return;
        }
        const items: DraftItem[] = r.items
          .filter((i) => i.slot)
          .map((i) => ({
            productId: i.productId,
            quantity: i.quantity,
            slot: i.slot!,
            productName: i.productName,
            slug: i.slug,
            thumbnail: i.thumbnail,
            price: i.unitPrice,
          }));
        draftStore.write({ name, items });
        router.push("/build");
      }
    } catch (err) {
      setError((err as Error).message);
      setApplying(false);
    }
  }

  return (
    <>
      <BuilderIntro
        title="Gợi ý cấu hình theo ngân sách"
        showRecommendLink={false}
        subtitle="Cho biết bạn có bao nhiêu tiền và dùng máy để làm gì. Hệ thống chia ngân sách cho từng linh kiện, chọn bộ tương thích tốt nhất và kiểm tra công suất nguồn."
      />

      <form onSubmit={submit} noValidate className="mb-6 rounded-2xl border border-border bg-surface p-5 sm:p-6">
        <fieldset>
          <legend className="mb-3 font-semibold">Bạn dùng máy để làm gì?</legend>
          <div className="grid gap-3 sm:grid-cols-3">
            {USE_CASES.map((c) => (
              <label
                key={c.value}
                className={`cursor-pointer rounded-xl border p-4 transition ${
                  useCase === c.value ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border hover:border-primary/40"
                }`}
              >
                <input
                  type="radio"
                  name="useCase"
                  value={c.value}
                  checked={useCase === c.value}
                  onChange={() => setUseCase(c.value)}
                  className="sr-only"
                />
                <span className="block font-semibold">{c.label}</span>
                <span className="mt-1 block text-sm text-muted">{c.hint}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="mt-5">
          <label htmlFor="budget" className="mb-2 block font-semibold">
            Ngân sách (triệu đồng)
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <input
              id="budget"
              inputMode="decimal"
              value={millions}
              onChange={(e) => setMillions(e.target.value.replace(/[^\d.,]/g, ""))}
              aria-invalid={!!budgetError}
              aria-describedby="budget-hint"
              className="h-11 w-32 rounded-lg border border-border bg-surface px-3 text-right text-lg font-semibold tabular-nums focus:border-primary focus:outline-none"
            />
            <span className="text-muted">triệu</span>
            <div className="flex flex-wrap gap-2 sm:ml-3">
              {PRESETS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setMillions(String(p))}
                  className={`rounded-full border px-3 py-1 text-sm font-medium transition ${
                    Number(millions) === p ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-primary/50"
                  }`}
                >
                  {p} tr
                </button>
              ))}
            </div>
          </div>
          <p id="budget-hint" className={`mt-1.5 text-sm ${budgetError ? "text-danger" : "text-muted"}`}>
            {budgetError ?? `= ${formatPrice(budget)}`}
          </p>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button type="submit" loading={loading} disabled={!!budgetError}>
            {result ? "Gợi ý lại" : "Gợi ý cấu hình"}
          </Button>
          <Link href="/build" className="text-sm font-medium text-muted hover:text-primary">
            Hoặc tự chọn từng linh kiện →
          </Link>
        </div>
      </form>

      {error && (
        <div className="mb-6">
          <Alert>{error}</Alert>
        </div>
      )}

      {result && <RecommendationView r={result} applying={applying} onApply={() => apply(result)} />}
    </>
  );
}

function RecommendationView({ r, applying, onApply }: { r: Recommendation; applying: boolean; onApply: () => void }) {
  const c = r.compatibility;
  const warnings = c?.issues ?? [];
  const usedPercent = r.budget ? Math.min(100, Math.round((r.totalPrice / r.budget) * 100)) : 0;

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <section className="lg:col-span-2" aria-labelledby="rec-parts">
        <h2 id="rec-parts" className="mb-3 text-lg font-bold">
          Cấu hình {labelOfUseCase(r.useCase).toLowerCase()} {Math.round(r.budget / 1_000_000)} triệu
        </h2>
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
          {r.items.map((item) => {
            const meta = item.slot ? SLOT_META[item.slot] : null;
            return (
              <li key={item.productId} className="flex items-center gap-4 p-4">
                <RemoteImage src={item.thumbnail} alt={item.productName} className="h-14 w-14 shrink-0 rounded-lg bg-white" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-primary">{meta?.label ?? "Linh kiện"}</p>
                  {item.slug ? (
                    <Link href={`/products/${item.slug}`} className="line-clamp-2 font-medium hover:text-primary">
                      {item.productName}
                    </Link>
                  ) : (
                    <p className="line-clamp-2 font-medium">{item.productName}</p>
                  )}
                </div>
                <p className="shrink-0 font-semibold tabular-nums">{formatPrice(item.lineTotal)}</p>
              </li>
            );
          })}
        </ul>

        {warnings.length > 0 && (
          <ul className="mt-4 space-y-2">
            {warnings.map((w, i) => (
              <li
                key={i}
                className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-700 dark:text-amber-400"
              >
                {w.message}
              </li>
            ))}
          </ul>
        )}
      </section>

      <aside className="space-y-4">
        <div className="rounded-2xl border border-border bg-surface p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm text-muted">Tổng cộng</p>
            <CompatBadge status={c?.status} />
          </div>
          <p className="mt-1 text-2xl font-extrabold text-primary tabular-nums">{formatPrice(r.totalPrice)}</p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-muted" aria-hidden>
            <div className="h-full rounded-full bg-primary" style={{ width: `${usedPercent}%` }} />
          </div>
          <dl className="mt-3 space-y-1 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted">Ngân sách</dt>
              <dd className="tabular-nums">{formatPrice(r.budget)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Còn lại</dt>
              <dd className="tabular-nums">{formatPrice(r.remainingBudget)}</dd>
            </div>
            {c?.estimatedPowerWatts != null && (
              <div className="flex justify-between">
                <dt className="text-muted">Công suất ước tính</dt>
                <dd className="tabular-nums">~{c.estimatedPowerWatts} W</dd>
              </div>
            )}
          </dl>
          <Button onClick={onApply} loading={applying} className="mt-4 w-full">
            Dùng cấu hình này
          </Button>
          <p className="mt-2 text-xs text-muted">Mở trong trang build để đổi linh kiện, lưu và đặt mua cả bộ.</p>
        </div>

        {r.allocations.length > 0 && (
          <div className="rounded-2xl border border-border bg-surface p-5">
            <h3 className="font-semibold">Ngân sách được chia thế nào</h3>
            <p className="mt-1 text-xs text-muted">Vạch mờ là phần dự kiến cho linh kiện, vạch đậm là số tiền đã dùng.</p>
            <ul className="mt-3 space-y-3">
              {r.allocations.map((a) => {
                const scale = Math.max(a.target, a.spent, 1);
                return (
                  <li key={a.slot}>
                    <div className="flex justify-between text-xs">
                      <span className="font-medium">{SLOT_META[a.slot].label}</span>
                      <span className="tabular-nums text-muted">
                        {formatPrice(a.spent)} / {formatPrice(a.target)}
                      </span>
                    </div>
                    <div className="relative mt-1 h-1.5 rounded-full bg-surface-muted">
                      <div className="absolute inset-y-0 left-0 rounded-full bg-primary/25" style={{ width: `${(a.target / scale) * 100}%` }} />
                      <div className="absolute inset-y-0 left-0 rounded-full bg-primary" style={{ width: `${(a.spent / scale) * 100}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </aside>
    </div>
  );
}
