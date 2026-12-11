"use client";

import { createContext, use, useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { addItem, parseStored, removeItem } from "./compare";
import type { AddResult, CompareItem } from "./compare";

const STORAGE_KEY = "pcshop:compare";

interface CompareContextValue {
  items: CompareItem[];
  has: (id: number) => boolean;
  add: (item: CompareItem) => AddResult;
  remove: (id: number) => void;
  clear: () => void;
}

const CompareContext = createContext<CompareContextValue | null>(null);

/**
 * The compare list lives in localStorage, not on the server: guests can use it, it costs no
 * request, and losing it (another browser) is harmless. It is read after mount, so the server
 * render and the first client render match (no hydration mismatch).
 */
export function CompareProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CompareItem[]>([]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage only exists after mount
    setItems(parseStored(localStorage.getItem(STORAGE_KEY)));
    // Another tab changed the list: follow it
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) setItems(parseStored(e.newValue));
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const save = useCallback((next: CompareItem[]) => {
    setItems(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }, []);

  const add = useCallback(
    (item: CompareItem) => {
      const result = addItem(items, item);
      if (result.ok) save(result.items);
      return result;
    },
    [items, save],
  );

  const remove = useCallback((id: number) => save(removeItem(items, id)), [items, save]);
  const clear = useCallback(() => save([]), [save]);

  const value = useMemo(
    () => ({ items, has: (id: number) => items.some((x) => x.id === id), add, remove, clear }),
    [items, add, remove, clear],
  );
  return <CompareContext value={value}>{children}</CompareContext>;
}

export function useCompare() {
  const ctx = use(CompareContext);
  if (!ctx) throw new Error("useCompare must be used within a CompareProvider");
  return ctx;
}
