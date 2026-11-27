"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { FormEvent } from "react";
import { ApiError } from "@/lib/api";
import { FLASH_STATE, flashSaleApi, formatShopTime, parseShopTime } from "@/lib/flash-sale";
import type { FlashSale, FlashSaleInput, FlashSaleState } from "@/lib/flash-sale";
import { useAsync } from "@/lib/use-async";
import { Modal } from "@/components/modal";
import { Alert, Button, EmptyState, Field, Pagination, TextareaField } from "@/components/ui";
import { PageHeader } from "../admin-shell";
import { RowActions, Table, Td, Th, useNotice } from "../table";

export function FlashStateBadge({ state }: { state: FlashSaleState }) {
  const meta = FLASH_STATE[state] ?? { label: state, className: "bg-muted/15 text-muted" };
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${meta.className}`}>{meta.label}</span>;
}

export function FlashSalesManager() {
  const [page, setPage] = useState(0);
  const { data, error, loading, reload } = useAsync(`flash-sales:${page}`, () => flashSaleApi.search(page));
  const [editing, setEditing] = useState<FlashSale | "new" | null>(null);
  const notice = useNotice();
  const router = useRouter();

  async function run(msg: string, fn: () => Promise<unknown>) {
    try {
      await fn();
      notice.show("success", msg);
      reload();
    } catch (err) {
      notice.show("error", (err as Error).message);
    }
  }

  return (
    <>
      <PageHeader
        title="Flash sale"
        subtitle="Chương trình giảm giá theo khung giờ, số suất giới hạn"
        action={<Button onClick={() => setEditing("new")}>+ Tạo chương trình</Button>}
      />
      {notice.node}
      {error && <Alert>{error}</Alert>}

      {data && data.content.length === 0 ? (
        <EmptyState>Chưa có chương trình flash sale nào.</EmptyState>
      ) : (
        <Table loading={loading && !data}>
          <thead>
            <tr>
              <Th>Chương trình</Th>
              <Th>Thời gian</Th>
              <Th className="text-center">Sản phẩm</Th>
              <Th>Trạng thái</Th>
              <Th className="text-right">Thao tác</Th>
            </tr>
          </thead>
          <tbody className={loading ? "opacity-60" : ""}>
            {data?.content.map((s) => {
              const active = s.status !== "INACTIVE" && s.state !== "INACTIVE";
              return (
                <tr key={s.id}>
                  <Td>
                    <Link href={`/admin/flash-sales/${s.id}`} className="font-semibold hover:text-primary">
                      {s.name}
                    </Link>
                  </Td>
                  <Td className="whitespace-nowrap text-xs text-muted">
                    <p>Từ {formatShopTime(s.startsAt)}</p>
                    <p>Đến {formatShopTime(s.endsAt)}</p>
                  </Td>
                  <Td className="text-center tabular-nums">{s.itemCount}</Td>
                  <Td>
                    <FlashStateBadge state={s.state} />
                  </Td>
                  <Td>
                    <RowActions
                      onEdit={() => setEditing(s)}
                      active={active}
                      onToggle={() => {
                        if (active && !confirm(`Tắt “${s.name}” ngay? Giá các sản phẩm trở về bình thường.`)) return;
                        run(active ? "Đã tắt chương trình." : "Đã bật chương trình.", () => flashSaleApi.setActive(s.id, !active));
                      }}
                      extra={
                        <>
                          <Link
                            href={`/admin/flash-sales/${s.id}`}
                            className="rounded-md bg-primary/10 px-2.5 py-1.5 text-xs font-semibold text-primary hover:bg-primary/20"
                          >
                            Sản phẩm
                          </Link>
                          <button
                            onClick={() =>
                              confirm(`Xoá hẳn “${s.name}”? Chỉ xoá được khi chưa có đơn nào dùng.`) &&
                              run("Đã xoá chương trình.", () => flashSaleApi.remove(s.id))
                            }
                            className="rounded-md px-2.5 py-1.5 text-xs font-semibold text-danger hover:bg-danger/10"
                          >
                            Xoá
                          </button>
                        </>
                      }
                    />
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}
      <div className="mt-5">
        <Pagination page={page} totalPages={data?.totalPages ?? 0} onChange={setPage} />
      </div>

      <Modal open={editing !== null} title={editing === "new" ? "Tạo flash sale" : "Sửa flash sale"} onClose={() => setEditing(null)}>
        {editing !== null && (
          <FlashSaleForm
            sale={editing === "new" ? null : editing}
            onDone={(saved, created) => {
              setEditing(null);
              if (created) router.push(`/admin/flash-sales/${saved.id}`);
              else {
                notice.show("success", "Đã cập nhật chương trình.");
                reload();
              }
            }}
          />
        )}
      </Modal>
    </>
  );
}

/** "2026-12-12T20:00:00" ↔ datetime-local "2026-12-12T20:00" (shop time, no zone). */
const toLocalInput = (s?: string) => (s ? s.slice(0, 16) : "");
const fromLocalInput = (v: string) => (v.length === 16 ? `${v}:00` : v);

export function FlashSaleForm({ sale, onDone }: { sale: FlashSale | null; onDone: (saved: FlashSale, created: boolean) => void }) {
  const [f, setF] = useState({
    name: sale?.name ?? "",
    description: sale?.description ?? "",
    startsAt: toLocalInput(sale?.startsAt),
    endsAt: toLocalInput(sale?.endsAt),
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [now] = useState(() => Date.now()); // snapshot when the form opens
  const started = !!sale && parseShopTime(sale.startsAt) <= now;
  const ended = !!sale && (sale.state === "ENDED" || parseShopTime(sale.endsAt) <= now);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    const name = f.name.trim();
    if (!name) errs.name = "Vui lòng nhập tên chương trình";
    else if (name.length > 255) errs.name = "Tối đa 255 ký tự";
    if (f.description.length > 1000) errs.description = "Tối đa 1000 ký tự";
    if (!f.startsAt) errs.startsAt = "Chọn giờ bắt đầu";
    if (!f.endsAt) errs.endsAt = "Chọn giờ kết thúc";
    else if (f.startsAt && f.endsAt <= f.startsAt) errs.endsAt = "Phải sau giờ bắt đầu";
    else if (!ended && parseShopTime(fromLocalInput(f.endsAt)) <= Date.now()) errs.endsAt = "Giờ kết thúc phải ở tương lai";
    setErrors(errs);
    if (Object.keys(errs).length) return;

    let body: FlashSaleInput = {
      name,
      description: f.description.trim(),
      startsAt: fromLocalInput(f.startsAt),
      endsAt: fromLocalInput(f.endsAt),
    };
    if (sale) {
      // PATCH: only send what changed (time rules reject touching a started/ended sale's times).
      const patch: FlashSaleInput = {};
      if (body.name !== sale.name) patch.name = body.name;
      if (body.description !== (sale.description ?? "")) patch.description = body.description;
      if (body.startsAt !== sale.startsAt?.slice(0, 19)) patch.startsAt = body.startsAt;
      if (body.endsAt !== sale.endsAt?.slice(0, 19)) patch.endsAt = body.endsAt;
      if (Object.keys(patch).length === 0) return onDone(sale, false);
      body = patch;
    }

    setSaving(true);
    setError(null);
    try {
      const saved = sale ? await flashSaleApi.update(sale.id, body) : await flashSaleApi.create(body);
      onDone(saved, !sale);
    } catch (err) {
      if (err instanceof ApiError) {
        const fe = { ...err.fieldErrors };
        if (fe.endsAfterStart) fe.endsAt = fe.endsAfterStart;
        setErrors(fe);
      }
      setError((err as Error).message);
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {error && <Alert>{error}</Alert>}
      <Field label="Tên chương trình" name="name" required value={f.name} onChange={(e) => setF((s) => ({ ...s, name: e.target.value }))} error={errors.name} placeholder="vd: Flash Sale 12.12" />
      <TextareaField
        label="Mô tả"
        name="description"
        rows={2}
        value={f.description}
        onChange={(e) => setF((s) => ({ ...s, description: e.target.value }))}
        error={errors.description}
        placeholder="vd: Giảm sốc linh kiện từ 20h đến 22h"
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Bắt đầu"
          name="startsAt"
          type="datetime-local"
          required
          value={f.startsAt}
          disabled={started}
          onChange={(e) => setF((s) => ({ ...s, startsAt: e.target.value }))}
          error={errors.startsAt}
          hint={started ? "Đã bắt đầu, không đổi được" : undefined}
        />
        <Field
          label="Kết thúc"
          name="endsAt"
          type="datetime-local"
          required
          value={f.endsAt}
          disabled={ended}
          onChange={(e) => setF((s) => ({ ...s, endsAt: e.target.value }))}
          error={errors.endsAt}
          hint={ended ? "Đã kết thúc, không đổi được" : undefined}
        />
      </div>
      <p className="text-xs text-muted">
        Giờ theo giờ Việt Nam. Giá sale áp dụng từ giờ bắt đầu đến trước giờ kết thúc. Muốn dừng ngay thì dùng nút <b>Tắt</b>.
      </p>
      <div className="flex justify-end">
        <Button type="submit" loading={saving}>
          {sale ? "Lưu thay đổi" : "Tạo và thêm sản phẩm"}
        </Button>
      </div>
    </form>
  );
}
