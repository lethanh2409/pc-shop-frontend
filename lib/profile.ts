import { api, tokenStore } from "./api";
import { qs } from "./catalog";
import { normalizeOrder } from "./shop";
import type { Order } from "./shop";
import type { Page, TokenPair, User } from "./types";

// ---- my profile ------------------------------------------------------------

export interface ProfileInput {
  /** "" clears the name. */
  fullName?: string;
  /** "" clears the phone. */
  phone?: string;
}

export const PHONE_RE = /^\+?\d{9,14}$/;

export const profileApi = {
  update: (body: ProfileInput) => api<User>("/users/me", { method: "PATCH", body, auth: true }),
  /**
   * Revokes every other session and returns a fresh token pair — store it right
   * away, the old refresh token is dead. Wrong current password is 400 (not 401).
   */
  changePassword: async (currentPassword: string, newPassword: string) => {
    const tokens = await api<TokenPair>("/users/me/password", {
      method: "POST",
      body: { currentPassword, newPassword },
      auth: true,
    });
    tokenStore.set(tokens);
  },
  /** New email starts unverified; a verification link is sent to it. */
  changeEmail: (newEmail: string, currentPassword: string) =>
    api<User>("/users/me/email", { method: "PUT", body: { newEmail, currentPassword }, auth: true }),
};

// ---- admin: users ----------------------------------------------------------

export type UserStatus = "ACTIVE" | "BANNED";

export interface UserQuery {
  keyword?: string;
  status?: string;
  role?: string;
  page: number;
  size?: number;
}

export interface UserDetail {
  user: User;
  orderCount: number;
  completedCount: number;
  totalSpent: number;
  lastOrderAt: string | null;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function normalizeDetail(d: any): UserDetail {
  return {
    user: d?.user ?? d,
    orderCount: Number(d?.orderCount ?? 0),
    completedCount: Number(d?.completedCount ?? 0),
    totalSpent: Number(d?.totalSpent ?? 0),
    lastOrderAt: d?.lastOrderAt ?? null,
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export const userAdminApi = {
  search: (q: UserQuery) =>
    api<Page<User>>(`/admin/users${qs({ keyword: q.keyword, status: q.status, role: q.role, page: q.page, size: q.size ?? 20 })}`, {
      auth: true,
    }),
  get: async (id: number | string) => normalizeDetail(await api<unknown>(`/admin/users/${id}`, { auth: true })),
  orders: async (id: number | string, page: number, size = 10): Promise<Page<Order>> => {
    const p = await api<Page<unknown>>(`/admin/users/${id}/orders${qs({ page, size })}`, { auth: true });
    return { ...p, content: p.content.map(normalizeOrder) };
  },
  /** Can't lock yourself or another admin (409). */
  setStatus: (id: number, status: UserStatus, reason?: string) =>
    api<User>(`/admin/users/${id}/status`, { method: "PATCH", body: { status, ...(reason ? { reason } : {}) }, auth: true }),
};
