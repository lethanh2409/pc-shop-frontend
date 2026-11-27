"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { FormEvent } from "react";
import { buildApi, draftStore } from "@/lib/builder";
import type { Build, Draft } from "@/lib/builder";
import { formatPrice } from "@/lib/catalog";
import { formatDateTime } from "@/lib/shop";
import { useAsync } from "@/lib/use-async";
import { Modal } from "@/components/modal";
import { Alert, Button, EmptyState, Field, Pagination } from "@/components/ui";
import { BuilderIntro } from "./build-home";

export const MAX_BUILDS = 20;

export function MyBuilds() {
  const router = useRouter();
  const [page, setPage] = useState(0);
  const { data, error, loading, reload } = useAsync(`my-builds:${page}`, () => buildApi.mine(page));
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState<Draft>(() => draftStore.read());
  const [importing, setImporting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  async function importDraft() {
    setImporting(true);
    setActionError(null);
    try {
      const build = await buildApi.create(draft.name || "Cấu hình của tôi");
      for (const it of draft.items) await buildApi.putItem(build.id, it.productId, it.quantity);
      draftStore.clear();
      router.push(`/build/${build.id}`);
    } catch (err) {
      setActionError((err as Error).message);
      setImporting(false);
      reload();
    }
  }

  async function remove(b: Build) {
    if (!confirm(`Xoá cấu hình "${b.name}"?`)) return;
    try {
      await buildApi.remove(b.id);
      reload();
    } catch (err) {
      setActionError((err as Error).message);
    }
  }

  return (
    <>
      <BuilderIntro
        title="Cấu hình PC của tôi"
        subtitle="Lưu tối đa 20 cấu hình. Hệ thống chỉ gợi ý linh kiện lắp vừa và kiểm tra công suất nguồn cho bạn."
      />

      {draft.items.length > 0 && (
        <div className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-primary/30 bg-primary/5 p-4">
          <p className="flex-1 text-sm">
            Bạn có cấu hình chưa lưu với <b>{draft.items.length} linh kiện</b> từ lúc chưa đăng nhập.
          </p>
          <Button onClick={importDraft} loading={importing} className="!h-9 text-sm">
            Lưu vào tài khoản
          </Button>
          <button
            onClick={() => {
              draftStore.clear();
              setDraft({ name: "", items: [] });
            }}
            className="text-sm font-medium text-muted hover:text-danger"
          >
            Bỏ qua
          </button>
        </div>
      )}

      {(error || actionError) && (
        <div className="mb-4">
          <Alert>{error ?? actionError}</Alert>
        </div>
      )}

      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-muted">{data ? `${data.totalElements}/${MAX_BUILDS} cấu hình` : ""}</p>
        <Button onClick={() => setCreating(true)} disabled={(data?.totalElements ?? 0) >= MAX_BUILDS}>
          + Tạo cấu hình mới
        </Button>
      </div>

      {!data && loading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {[0, 1].map((i) => (
            <div key={i} className="h-36 animate-pulse rounded-2xl bg-surface-muted" />
          ))}
        </div>
      ) : data && data.content.length === 0 ? (
        <EmptyState>Bạn chưa có cấu hình nào. Bấm “Tạo cấu hình mới” để bắt đầu.</EmptyState>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {data?.content.map((b) => (
            <li key={b.id} className="group relative rounded-2xl border border-border bg-surface p-5 transition hover:border-primary/40 hover:shadow-md">
              <Link href={`/build/${b.id}`} className="absolute inset-0" aria-label={`Mở ${b.name}`} />
              <div className="flex items-start justify-between gap-3">
                <h2 className="line-clamp-2 font-semibold group-hover:text-primary">{b.name}</h2>
                <CompatBadge status={b.compatibilityStatus} />
              </div>
              <p className="mt-1 text-xs text-muted">Sửa lần cuối {formatDateTime(b.updatedAt)}</p>
              <div className="mt-4 flex items-end justify-between">
                <div>
                  <p className="text-xs text-muted">{b.itemCount ? `${b.itemCount} linh kiện` : "Chưa có linh kiện"}</p>
                  <p className="text-xl font-extrabold text-primary tabular-nums">{formatPrice(b.totalPrice)}</p>
                </div>
                <button
                  onClick={() => remove(b)}
                  className="relative z-10 rounded-md px-2 py-1 text-xs font-semibold text-muted hover:bg-danger/10 hover:text-danger"
                >
                  Xoá
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-6">
        <Pagination page={page} totalPages={data?.totalPages ?? 0} onChange={setPage} />
      </div>

      <Modal open={creating} title="Tạo cấu hình mới" onClose={() => setCreating(false)}>
        {creating && <CreateForm onCreated={(id) => router.push(`/build/${id}`)} />}
      </Modal>
    </>
  );
}

function CreateForm({ onCreated }: { onCreated: (id: number) => void }) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n) return setError("Vui lòng đặt tên cho cấu hình");
    if (n.length > 100) return setError("Tối đa 100 ký tự");
    setSaving(true);
    setError(null);
    try {
      const b = await buildApi.create(n);
      onCreated(b.id);
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Field
        label="Tên cấu hình"
        name="name"
        required
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        error={error ?? undefined}
        placeholder="vd: PC Gaming 30 triệu"
      />
      <div className="flex justify-end">
        <Button type="submit" loading={saving}>
          Tạo và chọn linh kiện
        </Button>
      </div>
    </form>
  );
}

export function CompatBadge({ status }: { status?: string }) {
  if (!status) return null;
  const map: Record<string, [string, string]> = {
    COMPATIBLE: ["Tương thích", "bg-success/15 text-success"],
    INCOMPATIBLE: ["Không tương thích", "bg-danger/15 text-danger"],
    UNKNOWN: ["Chưa đủ thông tin", "bg-amber-500/15 text-amber-600 dark:text-amber-400"],
  };
  const [label, cls] = map[status] ?? [status, "bg-muted/15 text-muted"];
  return <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${cls}`}>{label}</span>;
}
