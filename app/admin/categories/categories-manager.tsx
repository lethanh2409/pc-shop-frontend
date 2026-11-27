"use client";

import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import { ApiError } from "@/lib/api";
import { categoryApi } from "@/lib/catalog";
import type { Category } from "@/lib/types";
import { useAsync } from "@/lib/use-async";
import { ImageInput } from "@/components/image-upload";
import { Modal } from "@/components/modal";
import {
  Alert,
  Button,
  EmptyState,
  Field,
  Pagination,
  RemoteImage,
  SelectField,
  StatusBadge,
  TextareaField,
} from "@/components/ui";
import { PageHeader } from "../admin-shell";
import { RowActions, Table, Td, Th, useNotice } from "../table";
import { SpecTemplates } from "./spec-templates";

export function CategoriesManager() {
  const [page, setPage] = useState(0);
  const list = useAsync(`categories:${page}`, () => categoryApi.listAdmin(page));
  // Every category, for parent names and the parent picker.
  const all = useAsync("categories:all", () => categoryApi.listAdmin(0, 100));
  const [editing, setEditing] = useState<Category | "new" | null>(null);
  const [specsFor, setSpecsFor] = useState<Category | null>(null);
  const notice = useNotice();

  const byId = useMemo(() => new Map((all.data?.content ?? []).map((c) => [c.id, c])), [all.data]);

  const reloadAll = () => {
    list.reload();
    all.reload();
  };

  async function toggle(c: Category) {
    const activate = c.status !== "ACTIVE";
    if (!activate && !confirm(`Ẩn danh mục "${c.categoryName}"?`)) return;
    try {
      await categoryApi.setActive(c.id, activate);
      notice.show("success", activate ? "Đã hiện danh mục." : "Đã ẩn danh mục.");
      reloadAll();
    } catch (err) {
      notice.show("error", (err as Error).message);
    }
  }

  const data = list.data;
  return (
    <>
      <PageHeader
        title="Danh mục"
        subtitle={data ? `${data.totalElements} danh mục` : undefined}
        action={<Button onClick={() => setEditing("new")}>+ Thêm danh mục</Button>}
      />
      {notice.node}
      {list.error && <Alert>{list.error}</Alert>}

      {data && data.content.length === 0 ? (
        <EmptyState>Chưa có danh mục nào. Hãy tạo danh mục đầu tiên (vd: CPU, VGA, RAM).</EmptyState>
      ) : (
        <Table loading={list.loading && !data}>
          <thead>
            <tr>
              <Th className="w-16">Ảnh</Th>
              <Th>Tên danh mục</Th>
              <Th>Danh mục cha</Th>
              <Th>Slot linh kiện</Th>
              <Th>Trạng thái</Th>
              <Th className="text-right">Thao tác</Th>
            </tr>
          </thead>
          <tbody>
            {data?.content.map((c) => (
              <tr key={c.id}>
                <Td>
                  <RemoteImage src={c.image} alt={c.categoryName} className="h-10 w-10 rounded" />
                </Td>
                <Td>
                  <p className="font-semibold">{c.categoryName}</p>
                  <p className="text-xs text-muted">#{c.id}</p>
                </Td>
                <Td className="text-muted">
                  {c.parentId ? (byId.get(c.parentId)?.categoryName ?? `#${c.parentId}`) : "—"}
                </Td>
                <Td>
                  {c.componentSlot ? (
                    <code className="rounded bg-surface-muted px-1.5 py-0.5 text-xs">{c.componentSlot}</code>
                  ) : (
                    <span className="text-muted">—</span>
                  )}
                </Td>
                <Td>
                  <StatusBadge status={c.status} activeLabel="Hoạt động" />
                </Td>
                <Td>
                  <RowActions
                    onEdit={() => setEditing(c)}
                    active={c.status === "ACTIVE"}
                    onToggle={() => toggle(c)}
                    extra={
                      <button
                        onClick={() => setSpecsFor(c)}
                        className="rounded-md px-2.5 py-1.5 text-xs font-semibold text-primary transition hover:bg-primary/10"
                      >
                        Thông số
                      </button>
                    }
                  />
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <div className="mt-5">
        <Pagination page={page} totalPages={data?.totalPages ?? 0} onChange={setPage} />
      </div>

      <Modal
        open={editing !== null}
        title={editing === "new" ? "Thêm danh mục" : "Sửa danh mục"}
        onClose={() => setEditing(null)}
      >
        {editing !== null && (
          <CategoryForm
            category={editing === "new" ? null : editing}
            all={all.data?.content ?? []}
            onDone={(msg) => {
              setEditing(null);
              notice.show("success", msg);
              reloadAll();
            }}
          />
        )}
      </Modal>

      <Modal
        open={specsFor !== null}
        wide
        title={`Mẫu thông số · ${specsFor?.categoryName ?? ""}`}
        onClose={() => setSpecsFor(null)}
      >
        {specsFor && <SpecTemplates categoryId={specsFor.id} />}
      </Modal>
    </>
  );
}

/** Ids of `rootId` and all its descendants (a category can't move under these). */
function subtreeIds(all: Category[], rootId: number): Set<number> {
  const ids = new Set([rootId]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const c of all) {
      if (c.parentId != null && ids.has(c.parentId) && !ids.has(c.id)) {
        ids.add(c.id);
        grew = true;
      }
    }
  }
  return ids;
}

function CategoryForm({
  category,
  all,
  onDone,
}: {
  category: Category | null;
  all: Category[];
  onDone: (msg: string) => void;
}) {
  const [form, setForm] = useState({
    parentId: category?.parentId ? String(category.parentId) : "",
    categoryName: category?.categoryName ?? "",
    componentSlot: category?.componentSlot ?? "",
    description: category?.description ?? "",
    image: category?.image ?? "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const excluded = category ? subtreeIds(all, category.id) : new Set<number>();
  const parentOptions = all.filter((c) => !excluded.has(c.id) && c.status === "ACTIVE");

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const name = form.categoryName.trim();
    const errs: Record<string, string> = {};
    if (!name) errs.categoryName = "Vui lòng nhập tên danh mục";
    else if (name.length > 100) errs.categoryName = "Tối đa 100 ký tự";
    if (form.componentSlot.length > 50) errs.componentSlot = "Tối đa 50 ký tự";
    if (form.description.length > 5000) errs.description = "Tối đa 5000 ký tự";
    if (form.image.length > 500) errs.image = "Tối đa 500 ký tự";
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const body = {
      parentId: form.parentId ? Number(form.parentId) : null,
      categoryName: name,
      componentSlot: form.componentSlot.trim(),
      description: form.description.trim(),
      image: form.image.trim(),
    };
    setSaving(true);
    setError(null);
    try {
      if (category) await categoryApi.update(category.id, body);
      else await categoryApi.create(body);
      onDone(category ? "Đã cập nhật danh mục." : "Đã thêm danh mục.");
    } catch (err) {
      if (err instanceof ApiError) setErrors(err.fieldErrors);
      setError((err as Error).message);
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {error && <Alert>{error}</Alert>}
      <Field
        label="Tên danh mục"
        name="categoryName"
        required
        value={form.categoryName}
        onChange={set("categoryName")}
        error={errors.categoryName}
        placeholder="vd: Bộ vi xử lý (CPU)"
        autoFocus
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Danh mục cha"
          name="parentId"
          value={form.parentId}
          onChange={set("parentId")}
          error={errors.parentId}
          hint={category?.parentId ? "Backend giữ nguyên cha cũ nếu chọn “Không có”" : undefined}
        >
          <option value="">— Không có (danh mục gốc) —</option>
          {parentOptions.map((c) => (
            <option key={c.id} value={c.id}>
              {c.categoryName}
            </option>
          ))}
        </SelectField>
        <Field
          label="Slot linh kiện"
          name="componentSlot"
          value={form.componentSlot}
          onChange={set("componentSlot")}
          error={errors.componentSlot}
          placeholder="vd: CPU, GPU, RAM"
          hint="Dùng cho tính năng build PC"
        />
      </div>
      <ImageInput
        label="Ảnh danh mục"
        value={form.image}
        onChange={(url) => setForm((f) => ({ ...f, image: url }))}
        purpose="CATEGORY"
        error={errors.image}
      />
      <TextareaField
        label="Mô tả"
        name="description"
        rows={3}
        value={form.description}
        onChange={set("description")}
        error={errors.description}
      />
      <div className="flex justify-end pt-2">
        <Button type="submit" loading={saving}>
          {category ? "Lưu thay đổi" : "Thêm danh mục"}
        </Button>
      </div>
    </form>
  );
}
