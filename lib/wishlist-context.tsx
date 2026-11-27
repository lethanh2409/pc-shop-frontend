"use client";

import { createContext, use, useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { wishlistApi } from "./account";
import { useAuth } from "./auth-context";

interface WishlistContextValue {
  has: (productId: number) => boolean;
  count: number;
  /** Returns the new state; throws on API error. */
  toggle: (productId: number) => Promise<boolean>;
  remove: (productId: number) => Promise<void>;
}

const WishlistContext = createContext<WishlistContextValue | null>(null);

export function WishlistProvider({ children }: { children: ReactNode }) {
  const { status, user } = useAuth();
  const userKey = status === "authenticated" ? (user?.username ?? "") : null;
  const [ids, setIds] = useState<{ key: string | null; set: Set<number> }>({ key: null, set: new Set() });

  useEffect(() => {
    if (userKey === null) return;
    let cancelled = false;
    // Load every page so the heart state is right on any product.
    (async () => {
      const set = new Set<number>();
      let page = 0;
      for (;;) {
        const p = await wishlistApi.list(page, 100);
        p.content.forEach((x) => set.add(x.id));
        if (++page >= p.totalPages) break;
      }
      if (!cancelled) setIds({ key: userKey, set });
    })().catch(() => !cancelled && setIds({ key: userKey, set: new Set() }));
    return () => {
      cancelled = true;
    };
  }, [userKey]);

  const current = ids.key === userKey && userKey !== null ? ids.set : null;

  const update = useCallback((productId: number, add: boolean) => {
    setIds((prev) => {
      const set = new Set(prev.set);
      if (add) set.add(productId);
      else set.delete(productId);
      return { ...prev, set };
    });
  }, []);

  const toggle = useCallback(
    async (productId: number) => {
      const adding = !current?.has(productId);
      update(productId, adding); // optimistic
      try {
        if (adding) await wishlistApi.add(productId);
        else await wishlistApi.remove(productId);
      } catch (err) {
        update(productId, !adding);
        throw err;
      }
      return adding;
    },
    [current, update],
  );

  const remove = useCallback(
    async (productId: number) => {
      await wishlistApi.remove(productId);
      update(productId, false);
    },
    [update],
  );

  const value = useMemo(
    () => ({ has: (id: number) => !!current?.has(id), count: current?.size ?? 0, toggle, remove }),
    [current, toggle, remove],
  );
  return <WishlistContext value={value}>{children}</WishlistContext>;
}

export function useWishlist() {
  const ctx = use(WishlistContext);
  if (!ctx) throw new Error("useWishlist must be used within a WishlistProvider");
  return ctx;
}
