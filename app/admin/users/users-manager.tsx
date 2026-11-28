"use client";

import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";
import { useAuth } from "@/lib/auth-context";
import { userAdminApi } from "@/lib/profile";
import type { UserStatus } from "@/lib/profile";
import { formatDateTime } from "@/lib/shop";
import { isAdmin, roleNames } from "@/lib/types";
import type { User } from "@/lib/types";
import { useAsync } from "@/lib/use-async";
import { Modal } from "@/components/modal";
import { Alert, Button, EmptyState, Pagination, TextareaField } from "@/components/ui";
import { PageHeader } from "../admin-shell";
import { Table, Td, Th, useNotice } from "../table";

const STATUS_TABS: { value: "" | UserStatus; label: string }[] = [
  { value: "", label: "Tất cả" },
  { value: "ACTIVE", label: "Đang hoạt động" },
  { value: "BANNED", label: "Bị khoá" },
];

export function UserStatusBadge({ status }: { status?: string }) {
  const banned = status === "BANNED";
  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${
        banned ? "bg-danger/15 text-danger" : "bg-success/15 text-success"
      }`}
    >
      {banned ? "Bị khoá" : "Hoạt động"}
    </span>
  );
}

export function RoleChips({ user }: { user: User }) {
  return (
    <div className="flex flex-wrap gap-1">
      {roleNames(user).map((r) => {
        const name = r.toUpperCase().replace(/^ROLE_/, "");
        return (
          <span
            key={r}
            className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${
              name === "ADMIN" ? "bg-primary/10 text-primary" : "bg-surface-muted text-muted"
            }`}
          >
            {name}
          </span>
        );
      })}
    </div>
  );
}

/** Whether the signed-in admin may lock/unlock this user (backend: not self, not other admins). */
export function canChangeStatus(me: User | null, target: User) {
  return !isAdmin(target) && !(me && (me.id === target.id || me.username === target.username));
}

export function UsersManager() {
  const { user: me } = useAuth();
  const [input, setInput] = useState("");
  const [keyword, setKeyword] = useState("");
  const [status, setStatus] = useState<"" | UserStatus>("");
  const [role, setRole] = useState("");
  const [page, setPage] = useState(0);
  const { data, error, loading, reload } = useAsync(`admin-users:${keyword}:${status}:${role}:${page}`, () =>
    userAdminApi.search({ keyword: keyword || undefined, status: status || undefined, role: role || undefined, page }),
  );
  const [locking, setLocking] = useState<User | null>(null);
  const notice = useNotice();

  async function unlock(u: User) {
    if (!confirm(`Mở khoá tài khoản @${u.username}?`)) return;
    try {
      await userAdminApi.setStatus(u.id!, "ACTIVE");
      notice.show("success", `Đã mở khoá @${u.username}.`);
      reload();
    } catch (err) {
      notice.show("error", (err as Error).message);
    }
  }

  return (
    <>
      <PageHeader title="Người dùng" subtitle={data ? `${data.totalElements} tài khoản` : undefined} />
      {notice.node}

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setKeyword(input.trim());
            setPage(0);
          }}
          className="flex min-w-0 flex-1 gap-2 sm:max-w-md"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Tên đăng nhập, họ tên, email, số điện thoại…"
            aria-label="Tìm người dùng"
            className="h-10 min-w-0 flex-1 rounded-lg border border-border bg-surface px-3 text-sm outline-none focus:border-primary"
          />
          <Button type="submit" variant="outline" className="!h-10 text-sm">
            Tìm
          </Button>
        </form>
        <div className="flex gap-1 rounded-xl border border-border bg-surface p-1">
          {STATUS_TABS.map((t) => (
            <button
              key={t.value || "all"}
              onClick={() => {
                setStatus(t.value);
                setPage(0);
              }}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                status === t.value ? "bg-primary text-primary-foreground" : "text-muted hover:bg-surface-muted hover:text-foreground"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <select
          value={role}
          onChange={(e) => {
            setRole(e.target.value);
            setPage(0);
          }}
          aria-label="Vai trò"
          className="h-10 rounded-lg border border-border bg-surface px-2 text-sm"
        >
          <option value="">Mọi vai trò</option>
          <option value="CUSTOMER">Khách hàng</option>
          <option value="ADMIN">Admin</option>
        </select>
      </div>

      {error && <Alert>{error}</Alert>}
      {data && data.content.length === 0 ? (
        <EmptyState>Không tìm thấy người dùng phù hợp.</EmptyState>
      ) : (
        <Table loading={loading && !data}>
          <thead>
            <tr>
              <Th>Người dùng</Th>
              <Th>Liên hệ</Th>
              <Th>Vai trò</Th>
              <Th>Ngày đăng ký</Th>
              <Th>Trạng thái</Th>
              <Th className="text-right">Thao tác</Th>
            </tr>
          </thead>
          <tbody className={loading ? "opacity-60" : ""}>
            {data?.content.map((u) => (
              <tr key={u.id ?? u.username}>
                <Td>
                  <Link href={`/admin/users/${u.id}`} className="font-semibold hover:text-primary">
                    {u.fullName || u.username}
                  </Link>
                  <p className="text-xs text-muted">@{u.username}</p>
                </Td>
                <Td className="text-sm">
                  <p className="flex items-center gap-1.5">
                    <span className="max-w-56 truncate">{u.email ?? "—"}</span>
                    {u.emailVerified === true && (
                      <span title="Email đã xác minh" className="text-success">
                        ✓
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-muted">{u.phone || "—"}</p>
                </Td>
                <Td>
                  <RoleChips user={u} />
                </Td>
                <Td className="whitespace-nowrap text-xs text-muted">{formatDateTime(u.createdAt)}</Td>
                <Td>
                  <UserStatusBadge status={u.status} />
                </Td>
                <Td>
                  <div className="flex justify-end gap-1.5 whitespace-nowrap">
                    <Link
                      href={`/admin/users/${u.id}`}
                      className="rounded-md bg-surface-muted px-2.5 py-1.5 text-xs font-semibold hover:bg-border"
                    >
                      Chi tiết
                    </Link>
                    {canChangeStatus(me, u) &&
                      (u.status === "BANNED" ? (
                        <button
                          onClick={() => unlock(u)}
                          className="rounded-md px-2.5 py-1.5 text-xs font-semibold text-success hover:bg-success/10"
                        >
                          Mở khoá
                        </button>
                      ) : (
                        <button
                          onClick={() => setLocking(u)}
                          className="rounded-md px-2.5 py-1.5 text-xs font-semibold text-danger hover:bg-danger/10"
                        >
                          Khoá
                        </button>
                      ))}
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <div className="mt-5">
        <Pagination page={page} totalPages={data?.totalPages ?? 0} onChange={setPage} />
      </div>

      <Modal open={locking !== null} title={`Khoá tài khoản @${locking?.username ?? ""}`} onClose={() => setLocking(null)}>
        {locking && (
          <LockForm
            user={locking}
            onDone={() => {
              notice.show("success", `Đã khoá @${locking.username}.`);
              setLocking(null);
              reload();
            }}
          />
        )}
      </Modal>
    </>
  );
}

export function LockForm({ user, onDone }: { user: User; onDone: (updated: User) => void }) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (reason.length > 500) return setError("Lý do tối đa 500 ký tự.");
    setSaving(true);
    setError(null);
    try {
      onDone(await userAdminApi.setStatus(user.id!, "BANNED", reason.trim() || undefined));
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="text-sm text-muted">
        Tài khoản bị đăng xuất khỏi mọi thiết bị và không đăng nhập được nữa. Phiên đang mở có thể còn dùng được tối đa 15 phút.
      </p>
      {error && <Alert>{error}</Alert>}
      <TextareaField
        label="Lý do (không bắt buộc, chỉ lưu trong log)"
        name="reason"
        rows={3}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="vd: Spam đánh giá"
      />
      <div className="flex justify-end">
        <Button type="submit" loading={saving} className="bg-danger hover:bg-danger/90">
          Khoá tài khoản
        </Button>
      </div>
    </form>
  );
}
