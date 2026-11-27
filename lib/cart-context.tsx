"use client";

import { createContext, use, useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useAuth } from "./auth-context";
import { cartApi } from "./shop";
import type { Cart } from "./shop";

interface CartContextValue {
  cart: Cart | null;
  /** True until the first cart load for a signed-in user finishes. */
  loading: boolean;
  count: number;
  refresh: () => Promise<void>;
  add: (productId: number, quantity: number) => Promise<Cart>;
  update: (productId: number, quantity: number) => Promise<Cart>;
  remove: (productId: number) => Promise<Cart>;
  clear: () => Promise<void>;
  /** Set the cart from outside, e.g. empty it after checkout. */
  setCart: (cart: Cart | null) => void;
}

const EMPTY: Cart = { items: [], totalQuantity: 0, subtotal: 0, hasUnavailableItems: false };
const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const { status, user } = useAuth();
  const [cart, setCart] = useState<Cart | null>(null);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);

  const userKey = status === "authenticated" ? (user?.username ?? "") : null;

  const refresh = useCallback(async () => {
    try {
      setCart(await cartApi.get());
    } catch {
      setCart(EMPTY);
    }
  }, []);

  useEffect(() => {
    if (userKey === null) return;
    let cancelled = false;
    cartApi.get().then(
      (c) => !cancelled && (setCart(c), setLoadedFor(userKey)),
      () => !cancelled && (setCart(EMPTY), setLoadedFor(userKey)),
    );
    return () => {
      cancelled = true;
    };
  }, [userKey]);

  const add = useCallback(async (productId: number, quantity: number) => {
    const c = await cartApi.add(productId, quantity);
    setCart(c);
    return c;
  }, []);
  const update = useCallback(async (productId: number, quantity: number) => {
    const c = await cartApi.update(productId, quantity);
    setCart(c);
    return c;
  }, []);
  const remove = useCallback(async (productId: number) => {
    const c = await cartApi.remove(productId);
    setCart(c);
    return c;
  }, []);
  const clear = useCallback(async () => {
    await cartApi.clear();
    setCart(EMPTY);
  }, []);

  // Guests have no cart; a cart loaded for another user is stale.
  const visibleCart = userKey !== null && loadedFor === userKey ? cart : null;

  const value = useMemo(
    () => ({
      cart: visibleCart,
      loading: userKey !== null && loadedFor !== userKey,
      count: visibleCart?.totalQuantity ?? 0,
      refresh,
      add,
      update,
      remove,
      clear,
      setCart,
    }),
    [visibleCart, userKey, loadedFor, refresh, add, update, remove, clear],
  );

  return <CartContext value={value}>{children}</CartContext>;
}

export function useCart() {
  const ctx = use(CartContext);
  if (!ctx) throw new Error("useCart must be used within a CartProvider");
  return ctx;
}
