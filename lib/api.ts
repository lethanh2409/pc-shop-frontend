import type { ApiResponse, TokenPair } from "./types";

const API_BASE = "/api/v1";
const ACCESS_KEY = "pcshop.accessToken";
const REFRESH_KEY = "pcshop.refreshToken";

export class ApiError extends Error {
  status: number;
  /** Field → message map returned by the backend on 400 validation errors. */
  fieldErrors: Record<string, string>;

  constructor(status: number, message: string, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

// ---- token storage ---------------------------------------------------------

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export const tokenStore = {
  get access() {
    return read(ACCESS_KEY);
  },
  get refresh() {
    return read(REFRESH_KEY);
  },
  set(tokens: TokenPair) {
    try {
      localStorage.setItem(ACCESS_KEY, tokens.accessToken);
      localStorage.setItem(REFRESH_KEY, tokens.refreshToken);
    } catch {}
  },
  clear() {
    try {
      localStorage.removeItem(ACCESS_KEY);
      localStorage.removeItem(REFRESH_KEY);
    } catch {}
  },
  keys: [ACCESS_KEY, REFRESH_KEY],
};

/** Fired when the session ends because refreshing failed. */
export const SESSION_EXPIRED_EVENT = "pcshop:session-expired";

// ---- refresh ---------------------------------------------------------------

let refreshing: Promise<boolean> | null = null;

/**
 * Refresh tokens are single-use and reusing one revokes every session, so two
 * tabs must never refresh with the same token. A Web Lock serializes refreshes
 * across tabs; after taking it we skip the call if another tab already rotated.
 */
function refreshTokens(staleRefresh: string): Promise<boolean> {
  if (refreshing) return refreshing;

  const run = async (): Promise<boolean> => {
    const current = tokenStore.refresh;
    if (!current) return false;
    if (current !== staleRefresh) return true; // another tab already refreshed

    const res = await fetch(`${API_BASE}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: current }),
    });
    if (!res.ok) {
      tokenStore.clear();
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
      return false;
    }
    const body = (await res.json()) as ApiResponse<TokenPair>;
    tokenStore.set(body.data);
    return true;
  };

  const locks = typeof navigator !== "undefined" ? navigator.locks : undefined;
  const p = (async () => (locks ? await locks.request("pcshop-refresh", run) : await run()))().finally(() => {
    refreshing = null;
  });
  refreshing = p;
  return p;
}

// ---- request ---------------------------------------------------------------

interface RequestOptions {
  method?: string;
  body?: unknown;
  auth?: boolean;
  signal?: AbortSignal;
}

export async function api<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, auth = false, signal } = opts;

  const send = (token: string | null) => {
    const headers: Record<string, string> = {};
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (token) headers.Authorization = `Bearer ${token}`;
    return fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  };

  let res: Response;
  try {
    res = await send(auth ? tokenStore.access : null);
    if (res.status === 401 && auth) {
      const staleRefresh = tokenStore.refresh;
      if (staleRefresh && (await refreshTokens(staleRefresh))) {
        res = await send(tokenStore.access);
      }
    }
  } catch (err) {
    if ((err as Error).name === "AbortError") throw err;
    throw new ApiError(0, "Không kết nối được tới máy chủ. Vui lòng thử lại sau.");
  }

  if (res.status === 204) return undefined as T;

  let payload: ApiResponse<unknown> | null = null;
  try {
    payload = await res.json();
  } catch {
    // non-JSON body (e.g. proxy error page)
  }

  if (!res.ok || payload?.success === false) {
    const fieldErrors =
      res.status === 400 && payload?.data && typeof payload.data === "object"
        ? (payload.data as Record<string, string>)
        : {};
    const message =
      payload?.message ||
      (res.status >= 500 ? "Máy chủ đang gặp sự cố. Vui lòng thử lại sau." : `Lỗi ${res.status}`);
    throw new ApiError(res.status, message, fieldErrors);
  }

  return (payload as ApiResponse<T>).data;
}
