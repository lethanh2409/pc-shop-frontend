"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { ApiError } from "@/lib/api";
import { specApi } from "@/lib/catalog";
import type { SpecDataType, SpecTemplate } from "@/lib/catalog";
import { useAsync } from "@/lib/use-async";
import { Alert, Button, Spinner } from "@/components/ui";

const DATA_TYPES: { value: SpecDataType; label: string }[] = [
  { value: "STRING", label: "Chữ" },
  { value: "NUMBER", label: "Số" },
  { value: "ENUM", label: "Lựa chọn" },
];

type Draft = { specKey: string; unit: string; dataType: SpecDataType; compatibilityKey: boolean; sortOrder: string };

const emptyDraft = (sortOrder: number): Draft => ({
  specKey: "",
  unit: "",
  dataType: "STRING",
  compatibilityKey: false,
  sortOrder: String(sortOrder),
});

export function SpecTemplates({ categoryId }: { categoryId: number }) {
  const { data, error, loading, reload } = useAsync(`specs:${categoryId}`, () => specApi.list(categoryId));
  const [editingId, setEditingId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function remove(t: SpecTemplate) {
    if (!confirm(`Xoá thông số "${t.specKey}"?`)) return;
    setActionError(null);
    try {
      await specApi.remove(categoryId, t.id);
      reload();
    } catch (err) {
      setActionError((err as Error).message);
    }
  }

  const nextOrder = (data?.reduce((m, t) => Math.max(m, t.sortOrder ?? 0), 0) ?? 0) + 1;

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        Sản phẩm thuộc danh mục này chỉ được nhập các thông số khai báo ở đây. Đánh dấu{" "}
        <b className="text-foreground">Tương thích</b> cho thông số dùng để so khớp khi build PC (vd: socket).
        Thông số kiểu <b className="text-foreground">Số</b> và <b className="text-foreground">Lựa chọn</b> tự thành bộ lọc ở trang sản phẩm; kiểu Chữ thì không.
      </p>
      {(error || actionError) && <Alert>{error ?? actionError}</Alert>}

      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full text-sm">
          <thead className="bg-surface-muted/60 text-left text-xs uppercase tracking-wide text-muted">
            <tr>
              <th className="px-3 py-2.5">Tên thông số</th>
              <th className="px-3 py-2.5">Đơn vị</th>
              <th className="px-3 py-2.5">Kiểu</th>
              <th className="px-3 py-2.5 text-center">Tương thích</th>
              <th className="px-3 py-2.5">Thứ tự</th>
              <th className="px-3 py-2.5" />
            </tr>
          </thead>
          <tbody>
            {loading && !data && (
              <tr>
                <td colSpan={6} className="py-8 text-center text-muted">
                  <Spinner className="mx-auto h-5 w-5" />
                </td>
              </tr>
            )}
            {data?.length === 0 && (
              <tr>
                <td colSpan={6} className="py-6 text-center text-muted">
                  Chưa có thông số nào.
                </td>
              </tr>
            )}
            {data?.map((t) =>
              editingId === t.id ? (
                <TemplateRow
                  key={t.id}
                  categoryId={categoryId}
                  template={t}
                  initial={{
                    specKey: t.specKey,
                    unit: t.unit ?? "",
                    dataType: t.dataType,
                    compatibilityKey: !!t.compatibilityKey,
                    sortOrder: String(t.sortOrder ?? 0),
                  }}
                  onDone={() => {
                    setEditingId(null);
                    reload();
                  }}
                  onCancel={() => setEditingId(null)}
                />
              ) : (
                <tr key={t.id} className="border-t border-border">
                  <td className="px-3 py-2.5 font-medium">{t.specKey}</td>
                  <td className="px-3 py-2.5 text-muted">{t.unit || "—"}</td>
                  <td className="px-3 py-2.5">{DATA_TYPES.find((d) => d.value === t.dataType)?.label ?? t.dataType}</td>
                  <td className="px-3 py-2.5 text-center">{t.compatibilityKey ? "✓" : ""}</td>
                  <td className="px-3 py-2.5 tabular-nums">{t.sortOrder ?? 0}</td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right">
                    <button
                      onClick={() => setEditingId(t.id)}
                      className="rounded-md px-2 py-1 text-xs font-semibold hover:bg-surface-muted"
                    >
                      Sửa
                    </button>
                    <button
                      onClick={() => remove(t)}
                      className="rounded-md px-2 py-1 text-xs font-semibold text-danger hover:bg-danger/10"
                    >
                      Xoá
                    </button>
                  </td>
                </tr>
              ),
            )}
            {data && (
              <TemplateRow
                key={`new-${data.length}`}
                categoryId={categoryId}
                initial={emptyDraft(nextOrder)}
                onDone={reload}
              />
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function TemplateRow({
  categoryId,
  template,
  initial,
  onDone,
  onCancel,
}: {
  categoryId: number;
  template?: SpecTemplate;
  initial: Draft;
  onDone: () => void;
  onCancel?: () => void;
}) {
  const [d, setD] = useState<Draft>(initial);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const specKey = d.specKey.trim();
    if (!specKey) return setError("Nhập tên thông số");
    if (specKey.length > 100) return setError("Tên tối đa 100 ký tự");
    if (d.unit.length > 20) return setError("Đơn vị tối đa 20 ký tự");
    const sortOrder = Number(d.sortOrder || 0);
    if (!Number.isInteger(sortOrder) || sortOrder < 0) return setError("Thứ tự phải là số nguyên ≥ 0");

    const body = {
      specKey,
      unit: d.unit.trim() || null,
      dataType: d.dataType,
      compatibilityKey: d.compatibilityKey,
      sortOrder,
    };
    setSaving(true);
    setError(null);
    try {
      if (template) await specApi.update(categoryId, template.id, body);
      else await specApi.create(categoryId, body);
      onDone();
    } catch (err) {
      const fe = err instanceof ApiError ? Object.values(err.fieldErrors) : [];
      setError(fe.length ? fe.join(". ") : (err as Error).message);
      setSaving(false);
    }
  }

  const input = "h-9 w-full rounded-md border border-border bg-surface px-2 text-sm outline-none focus:border-primary";
  const formId = `spec-form-${template?.id ?? "new"}`;
  return (
    <>
      <tr className={`border-t border-border ${template ? "bg-primary/5" : "bg-surface-muted/30"}`}>
        <td className="px-3 py-2">
          <form id={formId} onSubmit={submit} />
          <input
            form={formId}
            className={input}
            placeholder={template ? "" : "Thông số mới, vd: socket"}
            value={d.specKey}
            onChange={(e) => setD({ ...d, specKey: e.target.value })}
            aria-label="Tên thông số"
          />
        </td>
        <td className="px-3 py-2">
          <input
            form={formId}
            className={`${input} w-20`}
            placeholder="GB, W…"
            value={d.unit}
            onChange={(e) => setD({ ...d, unit: e.target.value })}
            aria-label="Đơn vị"
          />
        </td>
        <td className="px-3 py-2">
          <select
            form={formId}
            className={input}
            value={d.dataType}
            onChange={(e) => setD({ ...d, dataType: e.target.value as SpecDataType })}
            aria-label="Kiểu dữ liệu"
          >
            {DATA_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </td>
        <td className="px-3 py-2 text-center">
          <input
            form={formId}
            type="checkbox"
            className="h-4 w-4 accent-primary"
            checked={d.compatibilityKey}
            onChange={(e) => setD({ ...d, compatibilityKey: e.target.checked })}
            aria-label="Dùng để kiểm tra tương thích"
          />
        </td>
        <td className="px-3 py-2">
          <input
            form={formId}
            type="number"
            min={0}
            className={`${input} w-16`}
            value={d.sortOrder}
            onChange={(e) => setD({ ...d, sortOrder: e.target.value })}
            aria-label="Thứ tự"
          />
        </td>
        <td className="whitespace-nowrap px-3 py-2 text-right">
          {onCancel && (
            <button type="button" onClick={onCancel} className="mr-1 rounded-md px-2 py-1 text-xs font-semibold hover:bg-surface-muted">
              Huỷ
            </button>
          )}
          <Button form={formId} type="submit" loading={saving} className="!h-8 !px-3 text-xs">
            {template ? "Lưu" : "Thêm"}
          </Button>
        </td>
      </tr>
      {error && (
        <tr>
          <td colSpan={6} className="px-3 pb-2 text-xs text-danger">
            {error}
          </td>
        </tr>
      )}
    </>
  );
}
