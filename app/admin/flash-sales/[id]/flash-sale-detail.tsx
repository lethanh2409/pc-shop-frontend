"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import type { FormEvent } from "react";
import { ApiError } from "@/lib/api";
import { formatPrice, productApi } from "@/lib/catalog";
import type { Product } from "@/lib/catalog";
import { flashSaleApi, formatShopTime } from "@/lib/flash-sale";
import type { FlashSale, FlashSaleItem } from "@/lib/flash-sale";
import { useAsync } from "@/lib/use-async";
import { Countdown, FlashProgress } from "@/components/flash-sale";
import { Modal } from "@/components/modal";
import { Alert, Button, EmptyState, Field, RemoteImage, Spinner } from "@/components/ui";
import { Table, Td, Th, useNotice } from "../../table";
import { FlashSaleForm, FlashStateBadge } from "../flash-sales-manager";

type ItemModal = { kind: "add" } | { kind: "edit"; item: FlashSaleItem } | null;

export function FlashSaleDetail() {
  const { id } = useParams<{ id: string }>();
  const { data: loaded, error, loading, reload } = useAsync(`flash-sale:${id}`, () => flashSaleApi.get(id));
  // Item mutations return the whole sale — show that immediately, then refetch in the background.
  const [override, setOverride] = useState<FlashSale | null>(null);
  const sale = override && loaded && override.id === loaded.id ? override : loaded;
  const [editingSale, setEditingSale] = useState(false);
  const [itemModal, setItemModal] = useState<ItemModal>(null);
  const notice = useNotice();

  const apply = (s: FlashSale, msg: string) => {
    setOverride(s);
    notice.show("success", msg);
  };

  async function toggle() {
    if (!sale) return;
    const active = sale.status !== "INACTIVE" && sale.state !== "INACTIVE";
    if (active && !confirm("Tắt chương trình ngay? Giá các sản phẩm trở về bình thường.")) return;
    try {
      await flashSaleApi.setActive(sale.id, !active);
      setOverride(null);
      notice.show("success", active ? "Đã tắt chương trình." : "Đã bật chương trình.");
      reload();
    } catch (err) {
      notice.show("error", (err as Error).message);
    }
  }

  async function removeItem(it: FlashSaleItem) {
    if (!sale) return;
    if (!confirm(`Bỏ “${it.product.productName}” khỏi chương trình?`)) return;
    try {
      await flashSaleApi.removeItem(sale.id, it.id);
      setOverride(null);
      notice.show("success", "Đã bỏ sản phẩm khỏi chương trình.");
      reload();
    } catch (err) {
      const msg =
        err instanceof ApiError && err.status === 409
          ? "Sản phẩm đã có đơn dùng suất flash sale nên không bỏ được. Hãy sửa “Số suất” bằng số đã bán để ngừng bán giá sale."
          : (err as Error).message;
      notice.show("error", msg);
    }
  }

  if (error) return <Alert>{error}</Alert>;
  if (loading && !sale) return <Spinner className="h-6 w-6 text-muted" />;
  if (!sale) return null;

  const active = sale.status !== "INACTIVE" && sale.state !== "INACTIVE";
  const ended = sale.state === "ENDED";
  const sold = sale.items.reduce((s, i) => s + i.soldQuantity, 0);
  const revenue = sale.items.reduce((s, i) => s + i.soldQuantity * i.salePrice, 0);

  return (
    <>
      <Link href="/admin/flash-sales" className="text-sm text-muted hover:text-primary">
        ← Flash sale
      </Link>
      <div className="mb-5 mt-1 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="flex flex-wrap items-center gap-3 text-2xl font-bold tracking-tight">
            {sale.name} <FlashStateBadge state={sale.state} />
          </h1>
          <p className="text-sm text-muted">
            {formatShopTime(sale.startsAt)} – {formatShopTime(sale.endsAt)}
            {sale.description ? ` · ${sale.description}` : ""}
          </p>
          {(sale.state === "RUNNING" || sale.state === "UPCOMING") && (
            <p className="mt-2 flex items-center gap-2 text-sm">
              <span className="text-muted">{sale.state === "RUNNING" ? "Kết thúc sau" : "Bắt đầu sau"}</span>
              <Countdown target={sale.state === "RUNNING" ? sale.endsAt : sale.startsAt} onDone={reload} size="sm" />
            </p>
          )}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setEditingSale(true)}>
            Sửa thông tin
          </Button>
          {!ended && (
            <Button variant="outline" onClick={toggle} className={active ? "text-danger" : ""}>
              {active ? "Tắt" : "Bật lại"}
            </Button>
          )}
        </div>
      </div>
      {notice.node}

      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        {[
          ["Sản phẩm", sale.items.length.toLocaleString("vi-VN")],
          ["Suất đã bán", sold.toLocaleString("vi-VN")],
          ["Tiền hàng giá sale", formatPrice(revenue)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-border bg-surface p-4">
            <p className="text-sm text-muted">{label}</p>
            <p className="mt-1 text-2xl font-bold">{value}</p>
          </div>
        ))}
      </div>

      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="font-semibold">Sản phẩm trong chương trình</h2>
        {!ended && <Button onClick={() => setItemModal({ kind: "add" })}>+ Thêm sản phẩm</Button>}
      </div>

      {sale.items.length === 0 ? (
        <EmptyState>Chưa có sản phẩm. Thêm sản phẩm để chương trình hiện trên trang Flash Sale.</EmptyState>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Sản phẩm</Th>
              <Th className="text-right">Giá thường</Th>
              <Th className="text-right">Giá sale</Th>
              <Th className="w-44">Suất</Th>
              <Th className="text-center">Mỗi khách</Th>
              <Th className="text-right">Thao tác</Th>
            </tr>
          </thead>
          <tbody>
            {sale.items.map((it) => (
              <tr key={it.id}>
                <Td>
                  <div className="flex items-center gap-3">
                    <RemoteImage src={it.product.thumbnail} alt="" className="h-10 w-10 shrink-0 rounded border border-border bg-white" />
                    <div className="min-w-0">
                      <Link href={`/admin/products/${it.product.id}`} className="line-clamp-1 font-medium hover:text-primary">
                        {it.product.productName}
                      </Link>
                      {it.product.status !== "ACTIVE" && <p className="text-xs text-amber-600 dark:text-amber-400">Sản phẩm đang ẩn/hết hàng</p>}
                    </div>
                  </div>
                </Td>
                <Td className="whitespace-nowrap text-right text-muted tabular-nums">{formatPrice(it.regularPrice)}</Td>
                <Td className="whitespace-nowrap text-right tabular-nums">
                  <p className="font-semibold text-primary">{formatPrice(it.salePrice)}</p>
                  <p className="text-xs text-muted">-{it.discountPercent}%</p>
                </Td>
                <Td>
                  <FlashProgress sold={it.soldQuantity} limit={it.quantityLimit} />
                  <p className="mt-1 text-center text-xs text-muted tabular-nums">
                    {it.soldQuantity}/{it.quantityLimit} · còn {it.remainingQuantity}
                  </p>
                </Td>
                <Td className="text-center tabular-nums">{it.perUserLimit ?? "∞"}</Td>
                <Td>
                  <div className="flex justify-end gap-1.5 whitespace-nowrap">
                    <button
                      onClick={() => setItemModal({ kind: "edit", item: it })}
                      className="rounded-md bg-surface-muted px-2.5 py-1.5 text-xs font-semibold hover:bg-border"
                    >
                      Sửa
                    </button>
                    <button onClick={() => removeItem(it)} className="rounded-md px-2.5 py-1.5 text-xs font-semibold text-danger hover:bg-danger/10">
                      Bỏ
                    </button>
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}

      <Modal open={editingSale} title="Sửa flash sale" onClose={() => setEditingSale(false)}>
        {editingSale && (
          <FlashSaleForm
            sale={sale}
            onDone={(saved) => {
              setEditingSale(false);
              apply(saved, "Đã cập nhật chương trình.");
              reload();
            }}
          />
        )}
      </Modal>

      <Modal
        open={itemModal !== null}
        wide={itemModal?.kind === "add"}
        title={itemModal?.kind === "edit" ? `Sửa suất · ${itemModal.item.product.productName}` : "Thêm sản phẩm vào flash sale"}
        onClose={() => setItemModal(null)}
      >
        {itemModal && (
          <ItemForm
            sale={sale}
            item={itemModal.kind === "edit" ? itemModal.item : null}
            onDone={(saved, msg) => {
              setItemModal(null);
              apply(saved, msg);
              reload();
            }}
          />
        )}
      </Modal>
    </>
  );
}

function ItemForm({
  sale,
  item,
  onDone,
}: {
  sale: FlashSale;
  item: FlashSaleItem | null;
  onDone: (saved: FlashSale, msg: string) => void;
}) {
  const [product, setProduct] = useState<Product | null>(item?.product ?? null);
  const [salePrice, setSalePrice] = useState(item ? String(item.salePrice) : "");
  const [quantityLimit, setQuantityLimit] = useState(item ? String(item.quantityLimit) : "");
  const [perUserLimit, setPerUserLimit] = useState(item?.perUserLimit != null ? String(item.perUserLimit) : "1");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const regular = item?.regularPrice ?? product?.finalPrice ?? 0;
  const priceNum = Number(salePrice);
  const pct = salePrice && regular && priceNum > 0 && priceNum < regular ? Math.round((1 - priceNum / regular) * 100) : null;

  if (!product) {
    return <ProductPicker excludeIds={sale.items.map((i) => i.product.id)} onPick={setProduct} />;
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!/^\d+(\.\d{1,2})?$/.test(salePrice) || priceNum <= 0) errs.salePrice = "Giá sale phải lớn hơn 0";
    else if (priceNum >= regular) errs.salePrice = `Phải thấp hơn giá hiện tại (${formatPrice(regular)})`;
    if (!/^\d+$/.test(quantityLimit) || Number(quantityLimit) < 1) errs.quantityLimit = "Số nguyên ≥ 1";
    else if (item && Number(quantityLimit) < item.soldQuantity) errs.quantityLimit = `Không nhỏ hơn số đã bán (${item.soldQuantity})`;
    if (perUserLimit && (!/^\d+$/.test(perUserLimit) || Number(perUserLimit) < 1)) errs.perUserLimit = "Số nguyên ≥ 1 hoặc bỏ trống";
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const body = { salePrice: priceNum, quantityLimit: Number(quantityLimit), perUserLimit: perUserLimit ? Number(perUserLimit) : null };
    setSaving(true);
    setError(null);
    try {
      const saved = item
        ? await flashSaleApi.updateItem(sale.id, item.id, body)
        : await flashSaleApi.addItem(sale.id, { productId: product!.id, ...body });
      onDone(saved, item ? "Đã cập nhật suất flash sale." : "Đã thêm sản phẩm vào chương trình.");
    } catch (err) {
      if (err instanceof ApiError) setErrors(err.fieldErrors);
      setError((err as Error).message);
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {error && <Alert>{error}</Alert>}
      <div className="flex items-center gap-3 rounded-xl bg-surface-muted p-3">
        <RemoteImage src={product.thumbnail} alt="" className="h-12 w-12 shrink-0 rounded border border-border bg-white" />
        <div className="min-w-0 flex-1">
          <p className="line-clamp-1 font-semibold">{product.productName}</p>
          <p className="text-sm text-muted">Giá hiện tại: {formatPrice(regular)}</p>
        </div>
        {!item && (
          <button type="button" onClick={() => setProduct(null)} className="text-sm font-semibold text-primary hover:underline">
            Đổi
          </button>
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field
          label="Giá sale (VND)"
          name="salePrice"
          required
          inputMode="numeric"
          value={salePrice}
          onChange={(e) => setSalePrice(e.target.value)}
          error={errors.salePrice}
          hint={pct !== null ? `${formatPrice(priceNum)} · giảm ${pct}%` : undefined}
          autoFocus
        />
        <Field
          label="Số suất"
          name="quantityLimit"
          required
          inputMode="numeric"
          value={quantityLimit}
          onChange={(e) => setQuantityLimit(e.target.value)}
          error={errors.quantityLimit}
          hint={item ? `Đã bán ${item.soldQuantity}` : "Tổng suất cho mọi khách"}
        />
        <Field
          label="Tối đa mỗi khách"
          name="perUserLimit"
          inputMode="numeric"
          value={perUserLimit}
          onChange={(e) => setPerUserLimit(e.target.value)}
          error={errors.perUserLimit}
          hint="Bỏ trống = không giới hạn"
        />
      </div>
      <p className="text-xs text-muted">
        Hết suất (hoặc khách mua vượt giới hạn) thì phần dư tính giá thường. Muốn ngừng bán giá sale, đặt số suất bằng số đã bán.
      </p>
      <div className="flex justify-end">
        <Button type="submit" loading={saving}>
          {item ? "Lưu" : "Thêm vào chương trình"}
        </Button>
      </div>
    </form>
  );
}

function ProductPicker({ excludeIds, onPick }: { excludeIds: number[]; onPick: (p: Product) => void }) {
  const [input, setInput] = useState("");
  const [keyword, setKeyword] = useState("");
  const { data, loading, error } = useAsync(`fs-pick:${keyword}`, () =>
    productApi.searchAdmin({ keyword: keyword || undefined, status: "ACTIVE", size: 12, sort: "productName,asc" }),
  );
  const items = data?.content.filter((p) => !excludeIds.includes(p.id)) ?? [];

  return (
    <div className="space-y-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setKeyword(input.trim());
        }}
        className="flex gap-2"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Tìm theo tên hoặc SKU…"
          aria-label="Tìm sản phẩm"
          autoFocus
          className="h-11 min-w-0 flex-1 rounded-lg border border-border bg-surface px-3.5 outline-none focus:border-primary"
        />
        <Button type="submit" variant="outline">
          Tìm
        </Button>
      </form>
      {error && <Alert>{error}</Alert>}
      {!data && loading ? (
        <Spinner className="h-5 w-5 text-muted" />
      ) : items.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted">Không có sản phẩm đang bán phù hợp.</p>
      ) : (
        <ul className={`max-h-96 divide-y divide-border overflow-y-auto rounded-xl border border-border ${loading ? "opacity-60" : ""}`}>
          {items.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => onPick(p)} className="flex w-full items-center gap-3 p-3 text-left hover:bg-surface-muted">
                <RemoteImage src={p.thumbnail} alt="" className="h-10 w-10 shrink-0 rounded border border-border bg-white" />
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-1 font-medium">{p.productName}</span>
                  <span className="text-xs text-muted">{p.sku}</span>
                </span>
                <span className="whitespace-nowrap font-semibold tabular-nums">{formatPrice(p.finalPrice)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
