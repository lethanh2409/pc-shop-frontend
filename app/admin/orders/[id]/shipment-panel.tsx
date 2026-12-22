"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { ApiError } from "@/lib/api";
import { CARRIERS, orderApi, TRACKING_RE } from "@/lib/shop";
import type { Carrier, Order } from "@/lib/shop";
import { ShipmentInfo } from "@/components/order-ui";
import { Alert, Button } from "@/components/ui";

/** Tracking code of an order: set while CONFIRMED / SHIPPING, removable in any status. */
export function ShipmentPanel({ order, onSaved }: { order: Order; onSaved: (message: string) => void }) {
  const editable = order.status === "CONFIRMED" || order.status === "SHIPPING";
  const current = order.shipment;
  const [editing, setEditing] = useState(false);
  const [carrier, setCarrier] = useState<Carrier>(current?.carrier ?? "GHN");
  const [code, setCode] = useState(current?.trackingCode ?? "");
  const [busy, setBusy] = useState<"save" | "remove" | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!editable && !current) return null;

  async function save(e: FormEvent) {
    e.preventDefault();
    const value = code.trim();
    if (!TRACKING_RE.test(value)) return setError("Mã vận đơn 5–50 ký tự, chỉ gồm chữ không dấu, số và . - _");
    setBusy("save");
    setError(null);
    try {
      await orderApi.setShipment(order.id, carrier, value);
      setEditing(false);
      onSaved("Đã lưu mã vận đơn.");
    } catch (err) {
      setError((err instanceof ApiError && Object.values(err.fieldErrors)[0]) || (err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    if (!confirm("Gỡ mã vận đơn khỏi đơn này?")) return;
    setBusy("remove");
    setError(null);
    try {
      await orderApi.removeShipment(order.id);
      setCode("");
      setEditing(false);
      onSaved("Đã gỡ mã vận đơn.");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  const control = "h-10 rounded-lg border border-border bg-surface px-3 text-sm outline-none focus:border-primary";
  const showForm = editable && (editing || !current);

  return (
    <section className="mb-6 rounded-xl border border-border bg-surface p-5">
      <h2 className="mb-3 font-semibold">Vận chuyển</h2>
      {error && (
        <div className="mb-3">
          <Alert>{error}</Alert>
        </div>
      )}
      {showForm ? (
        <form onSubmit={save} className="flex flex-wrap items-center gap-2">
          <select value={carrier} onChange={(e) => setCarrier(e.target.value as Carrier)} aria-label="Đơn vị vận chuyển" className={control}>
            {CARRIERS.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Mã vận đơn, vd: GAHB4KLM"
            aria-label="Mã vận đơn"
            className={`${control} min-w-52 flex-1 font-mono placeholder:font-sans`}
          />
          <Button type="submit" loading={busy === "save"} disabled={busy !== null} className="!h-10 text-sm">
            Lưu mã
          </Button>
          {editing && (
            <Button type="button" variant="outline" onClick={() => setEditing(false)} className="!h-10 text-sm">
              Bỏ qua
            </Button>
          )}
          <p className="w-full text-xs text-muted">
            {order.status === "CONFIRMED"
              ? "Nhập mã trước khi bấm Giao hàng để email gửi khách có sẵn mã và link tra cứu."
              : "Đơn đang giao: lưu mã mới sẽ gửi thêm một email cho khách."}
          </p>
        </form>
      ) : (
        current && (
          <div className="flex flex-wrap items-end justify-between gap-3">
            <ShipmentInfo shipment={current} />
            <div className="flex gap-2">
              {editable && (
                <Button
                  variant="outline"
                  className="!h-9 px-4 text-sm"
                  onClick={() => {
                    setCarrier(current.carrier);
                    setCode(current.trackingCode);
                    setEditing(true);
                  }}
                >
                  Sửa mã
                </Button>
              )}
              <Button variant="outline" className="!h-9 px-4 text-sm text-danger" onClick={remove} loading={busy === "remove"}>
                Gỡ mã
              </Button>
            </div>
          </div>
        )
      )}
    </section>
  );
}
