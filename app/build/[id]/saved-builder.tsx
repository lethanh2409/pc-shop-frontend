"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import type { FormEvent } from "react";
import { ApiError } from "@/lib/api";
import { buildApi, SLOT_META } from "@/lib/builder";
import type { Slot } from "@/lib/builder";
import { useCart } from "@/lib/cart-context";
import { useAsync } from "@/lib/use-async";
import { BuilderView } from "@/components/builder/builder-view";
import { PartPicker } from "@/components/builder/part-picker";
import { Modal } from "@/components/modal";
import { Alert, Button, Spinner } from "@/components/ui";
import { CompatBadge } from "../my-builds";

export function SavedBuilder() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { setCart } = useCart();
  const { data: build, error, loading, reload } = useAsync(`build:${id}`, () =>
    buildApi.get(id).catch((err) => {
      if (err instanceof ApiError && err.status === 404) return null;
      throw err;
    }),
  );
  const [picking, setPicking] = useState<Slot | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function mutate(key: string, fn: () => Promise<unknown>) {
    setBusy(key);
    setActionError(null);
    try {
      await fn();
      reload();
    } catch (err) {
      setActionError((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  if (loading && !build) {
    return (
      <div className="grid min-h-[50vh] place-items-center text-muted">
        <Spinner className="h-6 w-6" />
      </div>
    );
  }
  if (error) return <Alert>{error}</Alert>;
  if (!build) {
    return (
      <div className="py-20 text-center">
        <h1 className="text-xl font-bold">Không tìm thấy cấu hình</h1>
        <Link href="/build" className="mt-4 inline-block font-semibold text-primary hover:underline">
          ← Cấu hình của tôi
        </Link>
      </div>
    );
  }

  const incompatible = build.compatibility?.status === "INCOMPATIBLE";

  async function addToCart() {
    setBusy("cart");
    setActionError(null);
    try {
      setCart(await buildApi.addToCart(build!.id));
      router.push("/cart");
    } catch (err) {
      setActionError((err as Error).message);
      setBusy(null);
    }
  }

  async function removeBuild() {
    if (!confirm(`Xoá cấu hình "${build!.name}"?`)) return;
    setBusy("delete");
    try {
      await buildApi.remove(build!.id);
      router.push("/build");
    } catch (err) {
      setActionError((err as Error).message);
      setBusy(null);
    }
  }

  return (
    <>
      <div className="mb-6">
        <Link href="/build" className="text-sm text-muted hover:text-primary">
          ← Cấu hình của tôi
        </Link>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <BuildName key={build.name} id={build.id} name={build.name} onSaved={reload} />
          <CompatBadge status={build.compatibility?.status} />
        </div>
      </div>

      {actionError && (
        <div className="mb-4">
          <Alert>{actionError}</Alert>
        </div>
      )}

      <BuilderView
        items={build.items}
        totalPrice={build.totalPrice}
        compatibility={build.compatibility}
        checking={loading}
        disabled={busy !== null}
        onPick={setPicking}
        onQty={(it, q) => mutate(`qty:${it.productId}`, () => buildApi.putItem(build.id, it.productId, q))}
        onRemove={(it) => mutate(`rm:${it.productId}`, () => buildApi.removeItem(build.id, it.productId))}
        actions={
          <>
            <Button
              onClick={addToCart}
              loading={busy === "cart"}
              disabled={busy !== null || build.items.length === 0 || incompatible}
              className="h-12 w-full text-base"
            >
              Thêm cả cấu hình vào giỏ
            </Button>
            {incompatible && (
              <p className="text-center text-xs text-danger">Sửa các lỗi tương thích trước khi đặt mua.</p>
            )}
            {!incompatible && build.compatibility && !build.compatibility.complete && build.items.length > 0 && (
              <p className="text-center text-xs text-muted">Cấu hình chưa đủ linh kiện bắt buộc, bạn vẫn có thể đặt mua.</p>
            )}
            <button
              onClick={removeBuild}
              disabled={busy !== null}
              className="w-full py-2 text-sm font-medium text-muted hover:text-danger disabled:opacity-50"
            >
              Xoá cấu hình
            </button>
          </>
        }
      />

      <Modal
        open={picking !== null}
        wide
        title={picking ? `Chọn ${SLOT_META[picking].label}` : ""}
        onClose={() => setPicking(null)}
      >
        {picking && (
          <PartPicker
            fetchKey={`cand:${build.id}:${picking}:${build.items.map((i) => i.productId).join(",")}`}
            selectedIds={build.items.map((i) => i.productId)}
            note={
              SLOT_META[picking].maxProducts === 1 && build.items.some((i) => i.slot === picking)
                ? "Chỉ hiện linh kiện lắp vừa cấu hình hiện tại. Chọn sản phẩm khác sẽ thay thế sản phẩm đang chọn."
                : "Chỉ hiện linh kiện lắp vừa với cấu hình hiện tại."
            }
            fetch={(page) => buildApi.candidates(build.id, picking, page)}
            onSelect={async (p) => {
              await buildApi.putItem(build.id, p.id, 1);
              setPicking(null);
              reload();
            }}
          />
        )}
      </Modal>
    </>
  );
}

function BuildName({ id, name, onSaved }: { id: number; name: string; onSaved: () => void }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(name);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const n = value.trim();
    if (!n || n.length > 100) return setError("Tên từ 1 đến 100 ký tự");
    if (n === name) return setEditing(false);
    setSaving(true);
    try {
      await buildApi.rename(id, n);
      setEditing(false);
      onSaved();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  if (!editing) {
    return (
      <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
        {name}
        <button
          onClick={() => setEditing(true)}
          aria-label="Đổi tên"
          className="grid h-8 w-8 place-items-center rounded-lg text-base text-muted hover:bg-surface-muted hover:text-foreground"
        >
          ✎
        </button>
      </h1>
    );
  }
  return (
    <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
      <input
        autoFocus
        value={value}
        onChange={(e) => setValue(e.target.value)}
        aria-label="Tên cấu hình"
        className="h-10 w-72 max-w-full rounded-lg border border-border bg-surface px-3 text-lg font-bold outline-none focus:border-primary"
      />
      <Button type="submit" loading={saving} className="!h-10">
        Lưu
      </Button>
      <button type="button" onClick={() => setEditing(false)} className="text-sm text-muted hover:text-foreground">
        Huỷ
      </button>
      {error && <p className="w-full text-sm text-danger">{error}</p>}
    </form>
  );
}
