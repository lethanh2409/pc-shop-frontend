"use client";

import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import { ApiError } from "@/lib/api";
import { OPERATORS, ruleApi, SLOT_META } from "@/lib/builder";
import type { CompatRule, RuleOperator, RuleSide } from "@/lib/builder";
import { categoryApi, specApi } from "@/lib/catalog";
import type { SpecTemplate } from "@/lib/catalog";
import type { Category } from "@/lib/types";
import { useAsync } from "@/lib/use-async";
import { Modal } from "@/components/modal";
import { Alert, Button, EmptyState, SelectField, Spinner, TextareaField } from "@/components/ui";
import { PageHeader } from "../admin-shell";
import { Table, Td, Th, useNotice } from "../table";

const opMeta = (op: RuleOperator) => OPERATORS.find((o) => o.value === op) ?? OPERATORS[0];

export function RulesManager() {
  const { data, error, loading, reload } = useAsync("rules", () => ruleApi.list());
  const cats = useAsync("rule-cats", () => categoryApi.listAdmin(0, 100));
  const [editing, setEditing] = useState<CompatRule | "new" | null>(null);
  const notice = useNotice();

  // Only categories with a component slot take part in compatibility checks.
  const slotCategories = useMemo(
    () => (cats.data?.content ?? []).filter((c) => c.componentSlot && c.componentSlot.toUpperCase() in SLOT_META),
    [cats.data],
  );

  async function remove(r: CompatRule) {
    if (!confirm(`Xoá luật “${r.source.specKey} ${opMeta(r.operator).symbol} ${r.target.specKey}”?`)) return;
    try {
      await ruleApi.remove(r.id);
      notice.show("success", "Đã xoá luật.");
      reload();
    } catch (err) {
      notice.show("error", (err as Error).message);
    }
  }

  return (
    <>
      <PageHeader
        title="Luật tương thích"
        subtitle="Dùng cho PC Builder: kiểm tra linh kiện có lắp được với nhau không"
        action={<Button onClick={() => setEditing("new")}>+ Thêm luật</Button>}
      />
      {notice.node}
      {error && <Alert>{error}</Alert>}

      <details className="mb-5 rounded-xl border border-border bg-surface p-4 text-sm">
        <summary className="cursor-pointer font-semibold">Hướng dẫn & ví dụ</summary>
        <div className="mt-3 space-y-2 text-muted">
          <p>
            Luật có dạng <b className="text-foreground">thông số nguồn · phép so sánh · thông số đích</b>, so theo cặp (slot, tên
            thông số) nên áp dụng cho cả danh mục con. Chỉ thông số đã bật <b className="text-foreground">Tương thích</b> trong mẫu
            thông số của danh mục mới chọn được.
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li>CPU <code>socket</code> = Mainboard <code>socket</code></li>
            <li>RAM <code>type</code> = Mainboard <code>ram_type</code></li>
            <li>Case <code>max_gpu_length</code> ≥ VGA <code>length</code></li>
            <li>Case <code>form_factors</code> chứa Mainboard <code>form_factor</code> (giá trị nguồn dạng “ATX, mATX, ITX”)</li>
          </ul>
          <p>
            Hệ thống còn tự kiểm tra công suất nguồn (<code>tdp</code>, <code>wattage</code>), số khe RAM (<code>ram_slots</code>,{" "}
            <code>modules</code>) mà không cần tạo luật.
          </p>
        </div>
      </details>

      {data && data.length === 0 ? (
        <EmptyState>Chưa có luật nào. Hãy tạo luật đầu tiên, ví dụ CPU socket = Mainboard socket.</EmptyState>
      ) : (
        <Table loading={loading && !data}>
          <thead>
            <tr>
              <Th>Thông số nguồn</Th>
              <Th className="text-center">So sánh</Th>
              <Th>Thông số đích</Th>
              <Th>Ghi chú</Th>
              <Th className="text-right">Thao tác</Th>
            </tr>
          </thead>
          <tbody>
            {data?.map((r) => (
              <tr key={r.id}>
                <Td>
                  <SideLabel side={r.source} />
                </Td>
                <Td className="text-center">
                  <span
                    title={opMeta(r.operator).label}
                    className="inline-grid h-8 min-w-8 place-items-center rounded-lg bg-primary/10 px-2 font-bold text-primary"
                  >
                    {opMeta(r.operator).symbol}
                  </span>
                </Td>
                <Td>
                  <SideLabel side={r.target} />
                </Td>
                <Td className="max-w-64 text-muted">
                  <p className="line-clamp-2">{r.note || "—"}</p>
                </Td>
                <Td>
                  <div className="flex justify-end gap-1.5 whitespace-nowrap">
                    <button
                      onClick={() => setEditing(r)}
                      className="rounded-md bg-surface-muted px-2.5 py-1.5 text-xs font-semibold hover:bg-border"
                    >
                      Sửa
                    </button>
                    <button
                      onClick={() => remove(r)}
                      className="rounded-md px-2.5 py-1.5 text-xs font-semibold text-danger hover:bg-danger/10"
                    >
                      Xoá
                    </button>
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}

      <Modal
        open={editing !== null}
        wide={editing === "new"}
        title={editing === "new" ? "Thêm luật tương thích" : "Sửa luật"}
        onClose={() => setEditing(null)}
      >
        {editing === "new" && (
          <CreateRuleForm
            categories={slotCategories}
            categoriesLoading={cats.loading}
            onDone={() => {
              setEditing(null);
              notice.show("success", "Đã thêm luật.");
              reload();
            }}
          />
        )}
        {editing && editing !== "new" && (
          <EditRuleForm
            rule={editing}
            onDone={() => {
              setEditing(null);
              notice.show("success", "Đã cập nhật luật.");
              reload();
            }}
          />
        )}
      </Modal>
    </>
  );
}

function SideLabel({ side }: { side: RuleSide }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">
        {side.slot ? SLOT_META[side.slot].label : (side.categoryName ?? "—")}
      </p>
      <p className="font-mono text-sm font-semibold">
        {side.specKey}
        {side.unit ? <span className="ml-1 font-sans text-xs font-normal text-muted">({side.unit})</span> : null}
      </p>
      {side.categoryName && side.slot && <p className="text-xs text-muted">{side.categoryName}</p>}
    </div>
  );
}

// ---- create ------------------------------------------------------------------

function useCompatSpecs(categoryId: string) {
  return useAsync(categoryId ? `specs:${categoryId}` : null, async () =>
    (await specApi.list(Number(categoryId))).filter((t) => t.compatibilityKey),
  );
}

function SidePicker({
  title,
  categories,
  categoryId,
  specId,
  onCategory,
  onSpec,
  error,
}: {
  title: string;
  categories: Category[];
  categoryId: string;
  specId: string;
  onCategory: (id: string) => void;
  onSpec: (id: string, spec: SpecTemplate | null) => void;
  error?: string;
}) {
  const specs = useCompatSpecs(categoryId);
  return (
    <div className="space-y-3 rounded-xl border border-border p-4">
      <p className="text-sm font-semibold">{title}</p>
      <SelectField label="Danh mục (slot)" name={`${title}-cat`} value={categoryId} onChange={(e) => onCategory(e.target.value)}>
        <option value="">— Chọn danh mục —</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.categoryName} · {c.componentSlot}
          </option>
        ))}
      </SelectField>
      <SelectField
        label="Thông số"
        name={`${title}-spec`}
        value={specId}
        disabled={!categoryId || specs.loading}
        onChange={(e) => onSpec(e.target.value, specs.data?.find((s) => String(s.id) === e.target.value) ?? null)}
        error={error}
        hint={
          categoryId && specs.data && specs.data.length === 0
            ? "Danh mục này chưa có thông số nào bật “Tương thích”"
            : undefined
        }
      >
        <option value="">{specs.loading ? "Đang tải…" : "— Chọn thông số —"}</option>
        {specs.data?.map((s) => (
          <option key={s.id} value={s.id}>
            {s.specKey}
            {s.unit ? ` (${s.unit})` : ""} · {s.dataType}
          </option>
        ))}
      </SelectField>
    </div>
  );
}

function CreateRuleForm({
  categories,
  categoriesLoading,
  onDone,
}: {
  categories: Category[];
  categoriesLoading: boolean;
  onDone: () => void;
}) {
  const [srcCat, setSrcCat] = useState("");
  const [srcSpec, setSrcSpec] = useState<{ id: string; spec: SpecTemplate | null }>({ id: "", spec: null });
  const [tgtCat, setTgtCat] = useState("");
  const [tgtSpec, setTgtSpec] = useState<{ id: string; spec: SpecTemplate | null }>({ id: "", spec: null });
  const [operator, setOperator] = useState<RuleOperator>("EQUAL");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const slotOf = (id: string) => categories.find((c) => String(c.id) === id)?.componentSlot?.toUpperCase();

  async function submit(e: FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!srcSpec.id) errs.source = "Chọn thông số nguồn";
    if (!tgtSpec.id) errs.target = "Chọn thông số đích";
    if (srcCat && tgtCat && slotOf(srcCat) === slotOf(tgtCat)) errs.target = "Hai thông số phải thuộc hai slot khác nhau";
    if ((operator === "GTE" || operator === "LTE") && (srcSpec.spec?.dataType !== "NUMBER" || tgtSpec.spec?.dataType !== "NUMBER"))
      errs.operator = "Phép ≥ / ≤ chỉ dùng cho hai thông số kiểu Số";
    if (note.length > 1000) errs.note = "Tối đa 1000 ký tự";
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setSaving(true);
    setError(null);
    try {
      await ruleApi.create({
        sourceSpecId: Number(srcSpec.id),
        targetSpecId: Number(tgtSpec.id),
        operator,
        ...(note.trim() ? { note: note.trim() } : {}),
      });
      onDone();
    } catch (err) {
      if (err instanceof ApiError) {
        const fe = err.fieldErrors;
        setErrors({ source: fe.sourceSpecId ?? "", target: fe.targetSpecId ?? "", operator: fe.operator ?? "", note: fe.note ?? "" });
      }
      setError((err as Error).message);
      setSaving(false);
    }
  }

  if (categoriesLoading) return <Spinner className="h-5 w-5 text-muted" />;
  if (categories.length < 2) {
    return <Alert>Cần ít nhất 2 danh mục có slot linh kiện (CPU, MAINBOARD…) để tạo luật.</Alert>;
  }

  const op = opMeta(operator);
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {error && <Alert>{error}</Alert>}
      <div className="grid items-start gap-4 md:grid-cols-[1fr_auto_1fr]">
        <SidePicker
          title="Nguồn"
          categories={categories}
          categoryId={srcCat}
          specId={srcSpec.id}
          onCategory={(id) => {
            setSrcCat(id);
            setSrcSpec({ id: "", spec: null });
          }}
          onSpec={(id, spec) => setSrcSpec({ id, spec })}
          error={errors.source || undefined}
        />
        <div className="flex flex-col gap-1.5 md:pt-12">
          <label htmlFor="operator" className="text-sm font-medium md:sr-only">
            Phép so sánh
          </label>
          <select
            id="operator"
            value={operator}
            onChange={(e) => setOperator(e.target.value as RuleOperator)}
            className="h-11 rounded-lg border border-border bg-surface px-3 text-center text-lg font-bold text-primary outline-none focus:border-primary"
          >
            {OPERATORS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.symbol} {o.label}
              </option>
            ))}
          </select>
        </div>
        <SidePicker
          title="Đích"
          categories={categories}
          categoryId={tgtCat}
          specId={tgtSpec.id}
          onCategory={(id) => {
            setTgtCat(id);
            setTgtSpec({ id: "", spec: null });
          }}
          onSpec={(id, spec) => setTgtSpec({ id, spec })}
          error={errors.target || undefined}
        />
      </div>
      {errors.operator ? (
        <p className="text-sm text-danger">{errors.operator}</p>
      ) : (
        <p className="text-xs text-muted">{op.hint}</p>
      )}

      {srcSpec.spec && tgtSpec.spec && (
        <p className="rounded-lg bg-surface-muted px-4 py-3 text-sm">
          Linh kiện <b>{slotOf(srcCat)}</b> có <code>{srcSpec.spec.specKey}</code> <b className="text-primary">{op.label.toLowerCase()}</b>{" "}
          <code>{tgtSpec.spec.specKey}</code> của <b>{slotOf(tgtCat)}</b>.
        </p>
      )}

      <TextareaField
        label="Ghi chú (hiện cho khách khi vi phạm)"
        name="note"
        rows={2}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        error={errors.note || undefined}
        placeholder="vd: CPU phải cùng socket với mainboard"
      />
      <div className="flex justify-end">
        <Button type="submit" loading={saving}>
          Thêm luật
        </Button>
      </div>
    </form>
  );
}

// ---- edit (operator + note only) ---------------------------------------------

function EditRuleForm({ rule, onDone }: { rule: CompatRule; onDone: () => void }) {
  const [operator, setOperator] = useState<RuleOperator>(rule.operator);
  const [note, setNote] = useState(rule.note ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (note.length > 1000) return setError("Ghi chú tối đa 1000 ký tự");
    setSaving(true);
    setError(null);
    try {
      // Empty string clears the note on the backend.
      await ruleApi.update(rule.id, { operator, note: note.trim() });
      onDone();
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {error && <Alert>{error}</Alert>}
      <div className="flex items-center justify-between gap-3 rounded-xl bg-surface-muted p-4">
        <SideLabel side={rule.source} />
        <span className="text-lg font-bold text-primary">{opMeta(operator).symbol}</span>
        <div className="text-right">
          <SideLabel side={rule.target} />
        </div>
      </div>
      <p className="text-xs text-muted">Không đổi được hai thông số. Muốn đổi, hãy xoá luật này và tạo luật mới.</p>
      <SelectField
        label="Phép so sánh"
        name="operator"
        value={operator}
        onChange={(e) => setOperator(e.target.value as RuleOperator)}
        hint={opMeta(operator).hint}
      >
        {OPERATORS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.symbol} {o.label}
          </option>
        ))}
      </SelectField>
      <TextareaField label="Ghi chú" name="note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
      <div className="flex justify-end">
        <Button type="submit" loading={saving}>
          Lưu thay đổi
        </Button>
      </div>
    </form>
  );
}
