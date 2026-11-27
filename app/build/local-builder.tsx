"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { buildApi, draftStore, putDraftItem, SLOT_META } from "@/lib/builder";
import type { BuildItem, Candidate, Draft, Slot } from "@/lib/builder";
import { categoryApi, productApi } from "@/lib/catalog";
import { useAsync } from "@/lib/use-async";
import { BuilderView } from "@/components/builder/builder-view";
import { PartPicker } from "@/components/builder/part-picker";
import { Modal } from "@/components/modal";
import { Alert } from "@/components/ui";
import { BuilderIntro } from "./build-home";

/** Builder for guests: kept in localStorage, checked with the public /builds/check. */
export function LocalBuilder() {
  // Rendered only after auth resolves on the client, so localStorage is available.
  const [draft, setDraft] = useState<Draft>(() => draftStore.read());
  const [picking, setPicking] = useState<Slot | null>(null);

  useEffect(() => draftStore.write(draft), [draft]);

  const payload = draft.items.map((i) => ({ productId: i.productId, quantity: i.quantity }));
  const check = useAsync(payload.length ? `check:${JSON.stringify(payload)}` : null, () => buildApi.check(payload));
  const categories = useAsync("builder-cats", () => categoryApi.listActive());

  const items: BuildItem[] = useMemo(() => {
    const priced = new Map((check.data?.items ?? []).map((i) => [i.productId, i]));
    return draft.items.map((d) => {
      const p = priced.get(d.productId);
      const unitPrice = p?.unitPrice ?? d.price;
      return {
        productId: d.productId,
        slot: d.slot,
        quantity: d.quantity,
        productName: p?.productName || d.productName,
        slug: p?.slug ?? d.slug,
        thumbnail: p?.thumbnail ?? d.thumbnail,
        unitPrice,
        lineTotal: unitPrice * d.quantity,
        status: p?.status,
      };
    });
  }, [draft.items, check.data]);

  const totalPrice = check.data && draft.items.length ? check.data.totalPrice : items.reduce((s, i) => s + i.lineTotal, 0);

  const slotCategories = (slot: Slot) =>
    (categories.data ?? []).filter((c) => (c.componentSlot ?? "").toUpperCase() === slot);

  const update = (fn: (d: Draft) => Draft) => setDraft(fn);

  return (
    <>
      <BuilderIntro
        title="Xây dựng cấu hình PC"
        subtitle="Chọn từng linh kiện, hệ thống tự kiểm tra tương thích và công suất nguồn. Đăng nhập để lưu cấu hình và đặt mua cả bộ."
      />
      {check.error && (
        <div className="mb-4">
          <Alert>
            Không kiểm tra được cấu hình: {check.error}. Một linh kiện có thể đã ngừng bán, hãy bỏ nó ra khỏi cấu hình.
          </Alert>
        </div>
      )}

      <BuilderView
        items={items}
        totalPrice={totalPrice}
        compatibility={draft.items.length ? (check.data?.compatibility ?? null) : null}
        checking={check.loading}
        onPick={setPicking}
        onQty={(it, q) =>
          update((d) => ({ ...d, items: d.items.map((i) => (i.productId === it.productId ? { ...i, quantity: q } : i)) }))
        }
        onRemove={(it) => update((d) => ({ ...d, items: d.items.filter((i) => i.productId !== it.productId) }))}
        actions={
          <>
            <Link
              href="/login?next=/build"
              className="flex h-12 w-full items-center justify-center rounded-lg bg-primary font-bold text-primary-foreground transition hover:bg-primary-hover"
            >
              Đăng nhập để lưu & đặt mua
            </Link>
            <p className="text-center text-xs text-muted">Cấu hình được giữ lại trên trình duyệt này sau khi đăng nhập.</p>
            {draft.items.length > 0 && (
              <button
                onClick={() => confirm("Xoá toàn bộ cấu hình đang chọn?") && update(() => ({ name: "", items: [] }))}
                className="w-full py-2 text-sm font-medium text-muted hover:text-danger"
              >
                Làm lại từ đầu
              </button>
            )}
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
          <GuestPicker
            slot={picking}
            categories={slotCategories(picking).map((c) => ({ key: String(c.id), label: c.categoryName }))}
            categoriesLoading={categories.loading}
            selectedIds={draft.items.map((i) => i.productId)}
            onSelect={async (p) => {
              // Throws on slot limits; PartPicker shows the message.
              const items = putDraftItem(draft.items, {
                productId: p.id,
                quantity: 1,
                slot: picking,
                productName: p.productName,
                slug: p.slug,
                thumbnail: p.thumbnail,
                price: p.finalPrice,
              });
              setDraft((d) => ({ ...d, items }));
              setPicking(null);
            }}
          />
        )}
      </Modal>
    </>
  );
}

function GuestPicker({
  slot,
  categories,
  categoriesLoading,
  selectedIds,
  onSelect,
}: {
  slot: Slot;
  categories: { key: string; label: string }[];
  categoriesLoading: boolean;
  selectedIds: number[];
  onSelect: Parameters<typeof PartPicker>[0]["onSelect"];
}) {
  if (!categoriesLoading && categories.length === 0) {
    return <Alert>Cửa hàng chưa có danh mục cho {SLOT_META[slot].label}.</Alert>;
  }
  if (categoriesLoading) return null;
  return (
    <PartPicker
      fetchKey={`guest:${slot}`}
      tabs={categories}
      searchable
      selectedIds={selectedIds}
      note="Danh sách chưa lọc theo tương thích. Đăng nhập để chỉ hiện linh kiện lắp vừa với cấu hình của bạn."
      fetch={async (page, tab, keyword) => {
        const res = await productApi.search({ categoryId: tab, keyword, page, size: 12, sort: "price,asc" });
        return { ...res, content: res.content.map((product): Candidate => ({ product, compatibility: "COMPATIBLE", warnings: [] })) };
      }}
      onSelect={onSelect}
    />
  );
}
