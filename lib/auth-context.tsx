"use client";

import { createContext, use, useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { api, ApiError, SESSION_EXPIRED_EVENT, tokenStore } from "./api";
import type { LoginRequest, RegisterRequest, TokenPair, User } from "./types";

type Status = "loading" | "authenticated" | "guest";

interface AuthContextValue {
  user: User | null;
  status: Status;
  login: (req: LoginRequest) => Promise<User>;
  register: (req: RegisterRequest) => Promise<void>;
  logout: () => Promise<void>;
  /** Re-fetch /auth/me (e.g. after the email gets verified). */
  reloadUser: () => Promise<User | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<Status>("loading");

  const loadMe = useCallback(async () => {
    if (!tokenStore.access && !tokenStore.refresh) {
      setUser(null);
      setStatus("guest");
      return null;
    }
    try {
      const me = await api<User>("/auth/me", { auth: true });
      setUser(me);
      setStatus("authenticated");
      return me;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) tokenStore.clear();
      setUser(null);
      setStatus("guest");
      return null;
    }
  }, []);

  useEffect(() => {
    // Restore the session from localStorage after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadMe();

    const onExpired = () => {
      setUser(null);
      setStatus("guest");
    };
    // Keep tabs in sync: login/logout in another tab updates this one.
    const onStorage = (e: StorageEvent) => {
      if (e.key === null || tokenStore.keys.includes(e.key)) loadMe();
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
      window.removeEventListener("storage", onStorage);
    };
  }, [loadMe]);

  const login = useCallback(
    async (req: LoginRequest) => {
      const tokens = await api<TokenPair>("/auth/login", { method: "POST", body: req });
      tokenStore.set(tokens);
      const me = await loadMe();
      if (!me) throw new ApiError(401, "Không lấy được thông tin tài khoản.");
      return me;
    },
    [loadMe],
  );

  const register = useCallback(async (req: RegisterRequest) => {
    await api<User>("/auth/register", { method: "POST", body: req });
  }, []);

  const logout = useCallback(async () => {
    const refreshToken = tokenStore.refresh;
    tokenStore.clear();
    setUser(null);
    setStatus("guest");
    if (refreshToken) {
      try {
        await api<void>("/auth/logout", { method: "POST", body: { refreshToken } });
      } catch {
        // Local session is already gone; the refresh token expires on its own.
      }
    }
  }, []);

  const value = useMemo(
    () => ({ user, status, login, register, logout, reloadUser: loadMe }),
    [user, status, login, register, logout, loadMe],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth() {
  const ctx = use(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}
