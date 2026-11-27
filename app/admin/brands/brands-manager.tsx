"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { ApiError } from "@/lib/api";
import { brandApi } from "@/lib/catalog";
import type { Brand } from "@/lib/types";
import { useAsync } from "@/lib/use-async";
import { Modal } from "@/components/modal";
import { Alert, Button, EmptyState, Field, Pagination, RemoteImage, StatusBadge } from "@/components/ui";
import { PageHeader } from "../admin-shell";
import { RowActions, Table, Td, Th, useNotice } from "../table";

export function BrandsManager() {
  const [page, setPage] = useState(0);
  const { data, error, loading, reload } = useAsync(`brands:${page}`, () => brandApi.listAdmin(page));
  const [editing, setEditing] = useState<Brand | "new" | null>(null);
  const notice = useNotice();

  async function toggle(b: Brand) {
    const activate = b.status !== "ACTIVE";
    if (!activate && !confirm(`Ẩn thương hiệu "${b.brandName}"?`)) return;
    try {
      await brandApi.setActive(b.id, activate);
      notice.show("success", activate ? "Đã hiện thương hiệu." : "Đã ẩn thương hiệu.");
      reload();
    } catch (err) {
      notice.show("error", (err as Error).message);
    }
  }

  return (
    <>
      <PageHeader
        title="Thương hiệu"
        subtitle={data ? `${data.totalElements} thương hiệu` : undefined}
        action={<Button onClick={() => setEditing("new")}>+ Thêm thương hiệu</Button>}
      />
      {notice.node}
      {error && <Alert>{error}</Alert>}

      {data && data.content.length === 0 ? (
        <EmptyState>Chưa có thương hiệu nào.</EmptyState>
      ) : (
        <Table loading={loading && !data}>
          <thead>
            <tr>
              <Th className="w-20">Logo</Th>
              <Th>Tên thương hiệu</Th>
              <Th>Trạng thái</Th>
              <Th className="text-right">Thao tác</Th>
            </tr>
          </thead>
          <tbody>
            {data?.content.map((b) => (
              <tr key={b.id}>
                <Td>
                  <RemoteImage src={b.image} alt={b.brandName} className="h-10 w-14 rounded" />
                </Td>
                <Td>
                  <p className="font-semibold">{b.brandName}</p>
                  <p className="text-xs text-muted">#{b.id}</p>
                </Td>
                <Td>
                  <StatusBadge status={b.status} activeLabel="Hoạt động" />
                </Td>
                <Td>
                  <RowActions
                    onEdit={() => setEditing(b)}
                    active={b.status === "ACTIVE"}
                    onToggle={() => toggle(b)}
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
        title={editing === "new" ? "Thêm thương hiệu" : "Sửa thương hiệu"}
        onClose={() => setEditing(null)}
      >
        {editing !== null && (
          <BrandForm
            brand={editing === "new" ? null : editing}
            onDone={(msg) => {
              setEditing(null);
              notice.show("success", msg);
              reload();
            }}
          />
        )}
      </Modal>
    </>
  );
}

function BrandForm({ brand, onDone }: { brand: Brand | null; onDone: (msg: string) => void }) {
  const [brandName, setBrandName] = useState(brand?.brandName ?? "");
  const [image, setImage] = useState(brand?.image ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const name = brandName.trim();
    const errs: Record<string, string> = {};
    if (!name) errs.brandName = "Vui lòng nhập tên thương hiệu";
    else if (name.length > 100) errs.brandName = "Tối đa 100 ký tự";
    if (image.length > 500) errs.image = "Tối đa 500 ký tự";
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setSaving(true);
    setError(null);
    try {
      const body = { brandName: name, image: image.trim() };
      if (brand) await brandApi.update(brand.id, body);
      else await brandApi.create(body);
      onDone(brand ? "Đã cập nhật thương hiệu." : "Đã thêm thương hiệu.");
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
        label="Tên thương hiệu"
        name="brandName"
        required
        value={brandName}
        onChange={(e) => setBrandName(e.target.value)}
        error={errors.brandName}
        placeholder="vd: ASUS"
        autoFocus
      />
      <Field
        label="URL logo"
        name="image"
        type="url"
        value={image}
        onChange={(e) => setImage(e.target.value)}
        error={errors.image}
        placeholder="https://…"
      />
      {image.trim() && <RemoteImage src={image.trim()} alt="Xem trước" className="h-16 w-32 rounded border border-border" />}
      <div className="flex justify-end gap-2 pt-2">
        <Button type="submit" loading={saving}>
          {brand ? "Lưu thay đổi" : "Thêm thương hiệu"}
        </Button>
      </div>
    </form>
  );
}
