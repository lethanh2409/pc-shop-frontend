"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { formatPrice } from "@/lib/catalog";
import { userAdminApi } from "@/lib/profile";
import { formatDateTime } from "@/lib/shop";
import { useAsync } from "@/lib/use-async";
import { Avatar } from "@/components/header";
import { Modal } from "@/components/modal";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/order-ui";
import { Alert, Button, EmptyState, Pagination, Spinner } from "@/components/ui";
import { Table, Td, Th, useNotice } from "../../table";
import { canChangeStatus, LockForm, RoleChips, UserStatusBadge } from "../users-manager";

export function UserDetailView() {
  const { id } = useParams<{ id: string }>();
  const { user: me } = useAuth();
  const { data, error, loading, reload } = useAsync(`admin-user:${id}`, () =>
    userAdminApi.get(id).catch((err) => {
      if (err instanceof ApiError && err.status === 404) return null;
      throw err;
    }),
  );
  const [page, setPage] = useState(0);
  const orders = useAsync(`admin-user-orders:${id}:${page}`, () => userAdminApi.orders(id, page));
  const [locking, setLocking] = useState(false);
  const notice = useNotice();

  if (error) return <Alert>{error}</Alert>;
  if (loading && data === undefined) return <Spinner className="h-6 w-6 text-muted" />;
  if (!data) {
    return (
      <div className="py-16 text-center">
        <p className="font-semibold">Không tìm thấy người dùng</p>
        <Link href="/admin/users" className="mt-3 inline-block text-sm font-semibold text-primary hover:underline">
          ← Danh sách người dùng
        </Link>
      </div>
    );
  }

  const u = data.user;
  const banned = u.status === "BANNED";
  const editable = canChangeStatus(me, u);

  async function unlock() {
    if (!confirm(`Mở khoá tài khoản @${u.username}?`)) return;
    try {
      await userAdminApi.setStatus(u.id!, "ACTIVE");
      notice.show("success", "Đã mở khoá tài khoản.");
      reload();
    } catch (err) {
      notice.show("error", (err as Error).message);
    }
  }

  const info: [string, React.ReactNode][] = [
    ["Tên đăng nhập", `@${u.username}`],
    [
      "Email",
      <>
        {u.email ?? "—"}
        {u.emailVerified === true && <span className="ml-2 text-xs font-semibold text-success">Đã xác minh</span>}
        {u.emailVerified === false && <span className="ml-2 text-xs font-semibold text-amber-600 dark:text-amber-400">Chưa xác minh</span>}
      </>,
    ],
    ["Số điện thoại", u.phone || "—"],
    ["Ngày đăng ký", formatDateTime(u.createdAt)],
  ];

  return (
    <>
      <Link href="/admin/users" className="text-sm text-muted hover:text-primary">
        ← Người dùng
      </Link>
      {notice.node}

      <div className="mb-6 mt-2 flex flex-wrap items-center gap-4 rounded-xl border border-border bg-surface p-5">
        <Avatar name={u.fullName || u.username} size="h-14 w-14 text-xl" />
        <div className="min-w-0 flex-1">
          <h1 className="flex flex-wrap items-center gap-2 text-xl font-bold">
            {u.fullName || u.username} <UserStatusBadge status={u.status} />
          </h1>
          <div className="mt-1">
            <RoleChips user={u} />
          </div>
        </div>
        {editable &&
          (banned ? (
            <Button variant="outline" onClick={unlock} className="text-success">
              Mở khoá tài khoản
            </Button>
          ) : (
            <Button variant="outline" onClick={() => setLocking(true)} className="text-danger">
              Khoá tài khoản
            </Button>
          ))}
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Tổng đơn", data.orderCount.toLocaleString("vi-VN"), "mọi trạng thái"],
          ["Đơn hoàn thành", data.completedCount.toLocaleString("vi-VN"), "đã giao"],
          ["Tổng chi tiêu", formatPrice(data.totalSpent), "đơn hoàn thành"],
          ["Đơn gần nhất", data.lastOrderAt ? formatDateTime(data.lastOrderAt) : "Chưa có", ""],
        ].map(([label, value, hint]) => (
          <div key={label} className="rounded-xl border border-border bg-surface p-5">
            <p className="text-sm text-muted">{label}</p>
            <p className="mt-1 text-2xl font-bold">{value}</p>
            {hint && <p className="text-xs text-muted">{hint}</p>}
          </div>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <section className="h-fit rounded-xl border border-border bg-surface">
          <h2 className="border-b border-border px-5 py-3.5 font-semibold">Thông tin</h2>
          <dl className="divide-y divide-border text-sm">
            {info.map(([label, value]) => (
              <div key={label} className="px-5 py-3">
                <dt className="text-xs text-muted">{label}</dt>
                <dd className="mt-0.5 break-words font-medium">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="xl:col-span-2">
          <h2 className="mb-3 font-semibold">Đơn hàng</h2>
          {orders.error ? (
            <Alert>{orders.error}</Alert>
          ) : orders.data && orders.data.content.length === 0 ? (
            <EmptyState>Người dùng chưa đặt đơn nào.</EmptyState>
          ) : (
            <Table loading={orders.loading && !orders.data}>
              <thead>
                <tr>
                  <Th>Mã đơn</Th>
                  <Th>Ngày đặt</Th>
                  <Th className="text-right">Tổng tiền</Th>
                  <Th>Thanh toán</Th>
                  <Th>Trạng thái</Th>
                </tr>
              </thead>
              <tbody className={orders.loading ? "opacity-60" : ""}>
                {orders.data?.content.map((o) => (
                  <tr key={o.id}>
                    <Td>
                      <Link href={`/admin/orders/${o.id}`} className="font-semibold hover:text-primary">
                        {o.code}
                      </Link>
                    </Td>
                    <Td className="whitespace-nowrap text-muted">{formatDateTime(o.createdAt)}</Td>
                    <Td className="whitespace-nowrap text-right font-semibold tabular-nums">{formatPrice(o.total)}</Td>
                    <Td>{o.paymentStatus ? <PaymentStatusBadge status={o.paymentStatus} /> : "—"}</Td>
                    <Td>
                      <OrderStatusBadge status={o.status} />
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
          <div className="mt-4">
            <Pagination page={page} totalPages={orders.data?.totalPages ?? 0} onChange={setPage} />
          </div>
        </section>
      </div>

      <Modal open={locking} title={`Khoá tài khoản @${u.username}`} onClose={() => setLocking(false)}>
        {locking && (
          <LockForm
            user={u}
            onDone={() => {
              setLocking(false);
              notice.show("success", "Đã khoá tài khoản.");
              reload();
            }}
          />
        )}
      </Modal>
    </>
  );
}
