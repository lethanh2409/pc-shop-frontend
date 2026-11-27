"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { bannerApi, isSafeLink } from "@/lib/account";
import type { Banner, BannerInput } from "@/lib/account";
import { ApiError } from "@/lib/api";
import { useAsync } from "@/lib/use-async";
import { ImageInput } from "@/components/image-upload";
import { Modal } from "@/components/modal";
import { Alert, Button, EmptyState, Field, Pagination, RemoteImage, StatusBadge } from "@/components/ui";
import { PageHeader } from "../admin-shell";
import { RowActions, Table, Td, Th, useNotice } from "../table";

export function BannersManager() {
  const [page, setPage] = useState(0);
  const { data, error, loading, reload } = useAsync(`banners:${page}`, () => bannerApi.search(page));
  const [editing, setEditing] = useState<Banner | "new" | null>(null);
  const notice = useNotice();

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
        title="Banner trang chủ"
        subtitle="Banner đang hiện chạy thành carousel trên trang chủ, số thứ tự nhỏ hiện trước"
        action={<Button onClick={() => setEditing("new")}>+ Thêm banner</Button>}
      />
      {notice.node}
      {error && <Alert>{error}</Alert>}

      {data && data.content.length === 0 ? (
        <EmptyState>Chưa có banner nào.</EmptyState>
      ) : (
        <Table loading={loading && !data}>
          <thead>
            <tr>
              <Th className="w-48">Ảnh</Th>
              <Th>Tiêu đề / Liên kết</Th>
              <Th className="text-center">Thứ tự</Th>
              <Th>Trạng thái</Th>
              <Th className="text-right">Thao tác</Th>
            </tr>
          </thead>
          <tbody>
            {data?.content.map((b) => (
              <tr key={b.id}>
                <Td>
                  <RemoteImage src={b.image} alt={b.title} className="aspect-[3/1] w-44 rounded border border-border !object-cover" />
                </Td>
                <Td>
                  <p className="font-semibold">{b.title}</p>
                  <p className="max-w-64 truncate text-xs text-muted">{b.link || "Không có liên kết"}</p>
                </Td>
                <Td className="text-center tabular-nums">{b.sortOrder}</Td>
                <Td>
                  <StatusBadge status={b.status} activeLabel="Đang hiện" />
                </Td>
                <Td>
                  <RowActions
                    onEdit={() => setEditing(b)}
                    active={b.status === "ACTIVE"}
                    onToggle={() =>
                      run(b.status === "ACTIVE" ? "Đã ẩn banner." : "Đã hiện banner.", () => bannerApi.setActive(b.id, b.status !== "ACTIVE"))
                    }
                    extra={
                      <button
                        onClick={() =>
                          confirm(`Xoá hẳn banner “${b.title}”? Muốn ẩn tạm thì dùng nút Ẩn.`) &&
                          run("Đã xoá banner.", () => bannerApi.remove(b.id))
                        }
                        className="rounded-md px-2.5 py-1.5 text-xs font-semibold text-danger hover:bg-danger/10"
                      >
                        Xoá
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

      <Modal open={editing !== null} wide title={editing === "new" ? "Thêm banner" : "Sửa banner"} onClose={() => setEditing(null)}>
        {editing !== null && (
          <BannerForm
            banner={editing === "new" ? null : editing}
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

function BannerForm({ banner, onDone }: { banner: Banner | null; onDone: (msg: string) => void }) {
  const [title, setTitle] = useState(banner?.title ?? "");
  const [image, setImage] = useState(banner?.image ?? "");
  const [link, setLink] = useState(banner?.link ?? "");
  const [sortOrder, setSortOrder] = useState(String(banner?.sortOrder ?? 0));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const t = title.trim();
    const l = link.trim();
    const order = Number(sortOrder || 0);
    const errs: Record<string, string> = {};
    if (!t) errs.title = "Vui lòng nhập tiêu đề";
    else if (t.length > 255) errs.title = "Tối đa 255 ký tự";
    if (!image) errs.image = "Vui lòng tải ảnh banner lên";
    if (l && (!isSafeLink(l) || l.length > 255)) errs.link = "Đường dẫn bắt đầu bằng / hoặc http(s)://, tối đa 255 ký tự";
    if (!Number.isInteger(order) || order < 0) errs.sortOrder = "Số nguyên ≥ 0";
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const body: BannerInput = { title: t, image, sortOrder: order };
    if (l) body.link = l;
    else if (banner?.link) body.clearLink = true;

    setSaving(true);
    setError(null);
    try {
      if (banner) await bannerApi.update(banner.id, body);
      else await bannerApi.create(body);
      onDone(banner ? "Đã cập nhật banner." : "Đã thêm banner.");
    } catch (err) {
      if (err instanceof ApiError) setErrors(err.fieldErrors);
      setError((err as Error).message);
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {error && <Alert>{error}</Alert>}
      <Field label="Tiêu đề" name="title" required value={title} onChange={(e) => setTitle(e.target.value)} error={errors.title} placeholder="vd: Black Friday giảm đến 20%" />
      <ImageInput label="Ảnh banner (tỉ lệ 3:1)" value={image} onChange={setImage} purpose="BANNER" error={errors.image} aspect="aspect-[3/1]" />
      <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
        <Field
          label="Liên kết khi bấm"
          name="link"
          value={link}
          onChange={(e) => setLink(e.target.value)}
          error={errors.link}
          placeholder="/products?categoryId=93"
          hint="Đường dẫn trong shop (bắt đầu bằng /) hoặc URL http(s). Bỏ trống nếu không cần."
        />
        <Field label="Thứ tự" name="sortOrder" inputMode="numeric" value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} error={errors.sortOrder} />
      </div>
      <div className="flex justify-end">
        <Button type="submit" loading={saving}>
          {banner ? "Lưu thay đổi" : "Thêm banner"}
        </Button>
      </div>
    </form>
  );
}
