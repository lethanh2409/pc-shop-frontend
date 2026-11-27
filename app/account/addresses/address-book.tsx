"use client";

import Link from "next/link";
import { useState } from "react";
import { addressApi, MAX_ADDRESSES } from "@/lib/account";
import type { Address } from "@/lib/account";
import { useAuth } from "@/lib/auth-context";
import { useAsync } from "@/lib/use-async";
import { AddressForm } from "@/components/address-form";
import { Modal } from "@/components/modal";
import { Alert, Button, EmptyState, Spinner } from "@/components/ui";

export function AddressBook() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useAsync("addresses", () => addressApi.list());
  const [editing, setEditing] = useState<Address | "new" | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function run(id: number, fn: () => Promise<unknown>) {
    setBusy(id);
    setActionError(null);
    try {
      await fn();
      reload();
    } catch (err) {
      setActionError((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  const count = data?.length ?? 0;

  return (
    <>
      <Link href="/account" className="text-sm text-muted hover:text-primary">
        ← Tài khoản
      </Link>
      <div className="mb-5 mt-1 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Sổ địa chỉ</h1>
          <p className="text-sm text-muted">
            {count}/{MAX_ADDRESSES} địa chỉ
          </p>
        </div>
        <Button onClick={() => setEditing("new")} disabled={count >= MAX_ADDRESSES}>
          + Thêm địa chỉ
        </Button>
      </div>

      {(error || actionError) && (
        <div className="mb-4">
          <Alert>{error ?? actionError}</Alert>
        </div>
      )}

      {loading && !data ? (
        <Spinner className="h-6 w-6 text-muted" />
      ) : data && data.length === 0 ? (
        <EmptyState>Bạn chưa lưu địa chỉ nào.</EmptyState>
      ) : (
        <ul className="space-y-3">
          {data?.map((a) => (
            <li
              key={a.id}
              className={`rounded-2xl border bg-surface p-5 ${a.isDefault ? "border-primary/40" : "border-border"} ${
                busy === a.id ? "opacity-60" : ""
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold">
                    {a.receiverName} <span className="font-normal text-muted">· {a.phone}</span>
                  </p>
                  <p className="mt-1 text-sm text-muted">{a.fullAddress}</p>
                  {a.isDefault && (
                    <span className="mt-2 inline-block rounded bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">Mặc định</span>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {!a.isDefault && (
                    <button
                      onClick={() => run(a.id, () => addressApi.setDefault(a.id))}
                      disabled={busy !== null}
                      className="rounded-md px-2.5 py-1.5 text-xs font-semibold text-primary hover:bg-primary/10"
                    >
                      Đặt mặc định
                    </button>
                  )}
                  <button onClick={() => setEditing(a)} className="rounded-md bg-surface-muted px-2.5 py-1.5 text-xs font-semibold hover:bg-border">
                    Sửa
                  </button>
                  <button
                    onClick={() => confirm("Xoá địa chỉ này?") && run(a.id, () => addressApi.remove(a.id))}
                    disabled={busy !== null}
                    className="rounded-md px-2.5 py-1.5 text-xs font-semibold text-danger hover:bg-danger/10"
                  >
                    Xoá
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal open={editing !== null} title={editing === "new" ? "Thêm địa chỉ" : "Sửa địa chỉ"} onClose={() => setEditing(null)}>
        {editing !== null && (
          <AddressForm
            address={editing === "new" ? null : editing}
            defaults={{ receiverName: user?.fullName ?? "", phone: user?.phone ?? "" }}
            onSaved={() => {
              setEditing(null);
              reload();
            }}
          />
        )}
      </Modal>
    </>
  );
}
