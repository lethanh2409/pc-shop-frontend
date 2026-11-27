import { api } from "./api";

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 72;
/** Backend sends at most one email per minute per account. */
export const RESEND_COOLDOWN_S = 60;

export const authFlowApi = {
  /** Always 200 — never reveals whether the email is registered. */
  forgotPassword: (email: string) => api<void>("/auth/forgot-password", { method: "POST", body: { email } }),
  /** Revokes every session of the account on success. */
  resetPassword: (token: string, newPassword: string) =>
    api<void>("/auth/reset-password", { method: "POST", body: { token, newPassword } }),
  /** Idempotent: an already-verified link still returns 200. */
  verifyEmail: (token: string) => api<void>("/auth/verify-email", { method: "POST", body: { token } }),
  resendVerification: () => api<void>("/auth/verify-email/resend", { method: "POST", auth: true }),
};

export function validatePassword(pw: string): string | null {
  if (!pw) return "Vui lòng nhập mật khẩu mới";
  if (pw.length < PASSWORD_MIN || pw.length > PASSWORD_MAX) return `Mật khẩu ${PASSWORD_MIN}–${PASSWORD_MAX} ký tự`;
  return null;
}
