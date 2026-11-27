"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { FormEvent } from "react";
import { api, ApiError } from "@/lib/api";
import { categoryApi, formatPrice, productApi, specApi } from "@/lib/catalog";
import type { Product, ProductPayload } from "@/lib/catalog";
import type { Brand, Page } from "@/lib/types";
import { useAsync } from "@/lib/use-async";
import { Alert, Button, Field, RemoteImage, SelectField, Spinner, TextareaField } from "@/components/ui";

interface FormState {
  productName: string;
  sku: string;
  price: string;
  discountPrice: string;
  categoryId: string;
  brandId: string;
  thumbnail: string;
  imageUrls: string;
  description: string;
}

function initialState(p: Product | null): FormState {
  return {
    productName: p?.productName ?? "",
    sku: p?.sku ?? "",
    price: p ? String(p.price) : "",
    discountPrice: p?.discountPrice != null ? String(p.discountPrice) : "",
    categoryId: p?.categoryId ? String(p.categoryId) : "",
    brandId: p?.brandId ? String(p.brandId) : "",
    thumbnail: p?.thumbnail ?? "",
    imageUrls: p?.imageUrls.join("\n") ?? "",
    description: p?.description ?? "",
  };
}

const PRICE_RE = /^\d{1,13}(\.\d{1,2})?$/;

export function ProductForm({ product }: { product: Product | null }) {
  const router = useRouter();
  const [form, setForm] = useState<FormState>(() => initialState(product));
  const [specValues, setSpecValues] = useState<Record<number, string>>(() =>
    Object.fromEntries(
      (product?.specifications ?? []).filter((s) => s.specTemplateId).map((s) => [s.specTemplateId!, s.value]),
    ),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Only ACTIVE categories/brands can be assigned, so use the public lists.
  const categories = useAsync("active-cats", () => categoryApi.listActive());
  const brands = useAsync("active-brands", () => api<Page<Brand>>("/brands?page=0&size=100&sort=brandName,asc"));
  const templates = useAsync(form.categoryId ? `tpl:${form.categoryId}` : null, () =>
    specApi.list(Number(form.categoryId)),
  );

  const set = (k: keyof FormState) => (e: { target: { value: string } }) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    if (errors[k])
      setErrors((prev) => {
        const next = { ...prev };
        delete next[k];
        return next;
      });
  };

  const imageList = form.imageUrls
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);

  function validate(): Record<string, string> {
    const e: Record<string, string> = {};
    const name = form.productName.trim();
    if (!name) e.productName = "Vui lòng nhập tên sản phẩm";
    else if (name.length > 255) e.productName = "Tối đa 255 ký tự";
    if (!/^[A-Za-z0-9_-]{1,50}$/.test(form.sku.trim())) e.sku = "1–50 ký tự: chữ, số, gạch ngang hoặc gạch dưới";
    if (!PRICE_RE.test(form.price) || Number(form.price) <= 0) e.price = "Giá phải là số lớn hơn 0";
    if (form.discountPrice) {
      if (!PRICE_RE.test(form.discountPrice)) e.discountPrice = "Giá khuyến mãi không hợp lệ";
      else if (Number(form.discountPrice) >= Number(form.price)) e.discountPrice = "Phải nhỏ hơn giá gốc";
    }
    if (!form.categoryId) e.categoryId = "Vui lòng chọn danh mục";
    if (form.thumbnail.length > 255) e.thumbnail = "Tối đa 255 ký tự";
    if (imageList.length > 10) e.imageUrls = "Tối đa 10 ảnh";
    else if (imageList.some((u) => u.length > 255)) e.imageUrls = "Mỗi URL tối đa 255 ký tự";
    if (form.description.length > 10000) e.description = "Tối đa 10000 ký tự";
    for (const t of templates.data ?? []) {
      const v = specValues[t.id]?.trim();
      if (v && t.dataType === "NUMBER" && Number.isNaN(Number(v))) e[`spec-${t.id}`] = "Phải là số";
    }
    return e;
  }

  async function onSubmit(ev: FormEvent) {
    ev.preventDefault();
    const errs = validate();
    setErrors(errs);
    if (Object.keys(errs).length) {
      setError("Vui lòng kiểm tra lại các trường được đánh dấu.");
      return;
    }

    const specifications = (templates.data ?? [])
      .map((t) => ({ specTemplateId: t.id, value: (specValues[t.id] ?? "").trim() }))
      .filter((s) => s.value);

    const body: ProductPayload = {
      productName: form.productName.trim(),
      sku: form.sku.trim(),
      price: Number(form.price),
      description: form.description.trim(),
      thumbnail: form.thumbnail.trim(),
      categoryId: Number(form.categoryId),
      imageUrls: imageList,
      specifications,
    };
    if (form.brandId) body.brandId = Number(form.brandId);
    if (form.discountPrice) body.discountPrice = Number(form.discountPrice);
    else if (product?.discountPrice != null) body.clearDiscount = true;

    setSaving(true);
    setError(null);
    try {
      if (product) {
        await productApi.update(product.id, body);
      } else {
        await productApi.create(body);
      }
      router.push("/admin/products");
    } catch (err) {
      if (err instanceof ApiError) setErrors(err.fieldErrors);
      setError((err as Error).message);
      setSaving(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  const discountPreview =
    form.discountPrice && Number(form.price) > 0 && Number(form.discountPrice) < Number(form.price)
      ? Math.round((1 - Number(form.discountPrice) / Number(form.price)) * 100)
      : null;

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      {error && <Alert>{error}</Alert>}

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card title="Thông tin cơ bản">
            <Field
              label="Tên sản phẩm"
              name="productName"
              required
              value={form.productName}
              onChange={set("productName")}
              error={errors.productName}
              placeholder="vd: AMD Ryzen 5 7600"
              hint={product ? `Slug: ${product.slug} (không đổi khi đổi tên)` : "Slug được tạo tự động từ tên"}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="SKU"
                name="sku"
                required
                value={form.sku}
                onChange={set("sku")}
                error={errors.sku}
                placeholder="vd: R5-7600"
              />
              <SelectField label="Thương hiệu" name="brandId" value={form.brandId} onChange={set("brandId")} error={errors.brandId}>
                <option value="">— Không chọn —</option>
                {brands.data?.content.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.brandName}
                  </option>
                ))}
              </SelectField>
            </div>
            <TextareaField
              label="Mô tả"
              name="description"
              rows={6}
              value={form.description}
              onChange={set("description")}
              error={errors.description}
              placeholder="Đặc điểm nổi bật, bảo hành, phụ kiện đi kèm…"
            />
          </Card>

          <Card
            title="Thông số kỹ thuật"
            subtitle={
              product && form.categoryId !== String(product.categoryId ?? "")
                ? "Đổi danh mục sẽ thay toàn bộ thông số theo mẫu của danh mục mới."
                : "Bỏ trống thông số không áp dụng."
            }
          >
            {!form.categoryId ? (
              <p className="text-sm text-muted">Chọn danh mục để nhập thông số.</p>
            ) : templates.loading ? (
              <Spinner className="h-5 w-5 text-muted" />
            ) : templates.error ? (
              <Alert>{templates.error}</Alert>
            ) : !templates.data?.length ? (
              <p className="text-sm text-muted">
                Danh mục này chưa có mẫu thông số.{" "}
                <Link href="/admin/categories" className="font-semibold text-primary hover:underline">
                  Khai báo thông số
                </Link>
              </p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {templates.data.map((t) => (
                  <Field
                    key={t.id}
                    label={`${t.specKey}${t.unit ? ` (${t.unit})` : ""}`}
                    name={`spec-${t.id}`}
                    inputMode={t.dataType === "NUMBER" ? "decimal" : undefined}
                    value={specValues[t.id] ?? ""}
                    onChange={(e) => setSpecValues((v) => ({ ...v, [t.id]: e.target.value }))}
                    error={errors[`spec-${t.id}`]}
                    hint={t.compatibilityKey ? "Dùng để kiểm tra tương thích" : undefined}
                  />
                ))}
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Phân loại">
            <SelectField
              label="Danh mục"
              name="categoryId"
              required
              value={form.categoryId}
              onChange={set("categoryId")}
              error={errors.categoryId}
            >
              <option value="">— Chọn danh mục —</option>
              {categories.data?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.categoryName}
                </option>
              ))}
            </SelectField>
          </Card>

          <Card title="Giá bán">
            <Field
              label="Giá gốc (VND)"
              name="price"
              required
              inputMode="numeric"
              value={form.price}
              onChange={set("price")}
              error={errors.price}
              placeholder="5490000"
              hint={PRICE_RE.test(form.price) ? formatPrice(Number(form.price)) : undefined}
            />
            <Field
              label="Giá khuyến mãi (VND)"
              name="discountPrice"
              inputMode="numeric"
              value={form.discountPrice}
              onChange={set("discountPrice")}
              error={errors.discountPrice}
              placeholder="Bỏ trống nếu không giảm giá"
              hint={
                discountPreview !== null
                  ? `${formatPrice(Number(form.discountPrice))} · giảm ${discountPreview}%`
                  : undefined
              }
            />
          </Card>

          <Card title="Hình ảnh">
            <Field
              label="Ảnh đại diện (URL)"
              name="thumbnail"
              type="url"
              value={form.thumbnail}
              onChange={set("thumbnail")}
              error={errors.thumbnail}
              placeholder="https://…"
            />
            {form.thumbnail.trim() && (
              <RemoteImage src={form.thumbnail.trim()} alt="Ảnh đại diện" className="aspect-square w-full rounded-lg border border-border bg-white" />
            )}
            <TextareaField
              label="Ảnh chi tiết"
              name="imageUrls"
              rows={4}
              value={form.imageUrls}
              onChange={set("imageUrls")}
              error={errors.imageUrls}
              placeholder={"Mỗi dòng một URL, tối đa 10 ảnh"}
              hint={`${imageList.length}/10 ảnh`}
            />
            {imageList.length > 0 && (
              <div className="grid grid-cols-5 gap-2">
                {imageList.slice(0, 10).map((u, i) => (
                  <RemoteImage key={i} src={u} alt={`Ảnh ${i + 1}`} className="aspect-square w-full rounded border border-border bg-white" />
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      <div className="sticky bottom-0 -mx-4 flex justify-end gap-2 border-t border-border bg-background/95 px-4 py-3 backdrop-blur">
        <Link
          href="/admin/products"
          className="inline-flex h-11 items-center rounded-lg border border-border bg-surface px-5 font-semibold hover:bg-surface-muted"
        >
          Huỷ
        </Link>
        <Button type="submit" loading={saving}>
          {product ? "Lưu thay đổi" : "Tạo sản phẩm"}
        </Button>
      </div>
    </form>
  );
}

function Card({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4 rounded-xl border border-border bg-surface p-5">
      <div>
        <h2 className="font-semibold">{title}</h2>
        {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
      </div>
      {children}
    </section>
  );
}
