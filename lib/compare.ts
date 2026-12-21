"use client";

import { useSyncExternalStore } from "react";
import { categoryApi, COMPARE_MAX } from "./catalog";
import type { Product } from "./catalog";

export interface CompareItem {
  id: number;
  productName: string;
  thumbnail?: string | null;
  categoryId?: number;
}

const KEY = "pcshop.compare";
const NONE: CompareItem[] = [];
const listeners = new Set<() => void>();
let cache: CompareItem[] | null = null;

function read(): CompareItem[] {
  if (cache) return cache;
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    cache = Array.isArray(v) ? v.filter((i) => typeof i?.id === "number").slice(0, COMPARE_MAX) : NONE;
  } catch {
    cache = NONE;
  }
  return cache;
}

function write(items: CompareItem[]) {
  cache = items;
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
  } catch {}
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key !== null && e.key !== KEY) return;
    cache = null;
    cb();
  };
  listeners.add(cb);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

/** The API only compares products under the same root category. */
async function sameKind(a?: number, b?: number): Promise<boolean> {
  if (!a || !b || a === b) return true;
  try {
    const parents = new Map((await categoryApi.listActive()).map((c) => [c.id, c.parentId ?? null]));
    const root = (id: number) => {
      let cur = id;
      for (let i = 0; i < 10; i++) {
        const p = parents.get(cur);
        if (!p) break;
        cur = p;
      }
      return cur;
    };
    return root(a) === root(b);
  } catch {
    return true; // can't tell: the compare page shows the server's answer
  }
}

export const compareStore = {
  /** Adds or removes; throws with a message for the user when it can't be added. */
  async toggle(p: Product) {
    if (read().some((i) => i.id === p.id)) return compareStore.remove(p.id);
    if (read().length >= COMPARE_MAX) throw new Error(`Chỉ so sánh tối đa ${COMPARE_MAX} sản phẩm.`);
    if (!(await sameKind(read()[0]?.categoryId, p.categoryId))) throw new Error("Chỉ so sánh được sản phẩm cùng loại.");
    const items = read();
    if (items.length >= COMPARE_MAX || items.some((i) => i.id === p.id)) return;
    write([...items, { id: p.id, productName: p.productName, thumbnail: p.thumbnail, categoryId: p.categoryId }]);
  },
  remove(id: number) {
    write(read().filter((i) => i.id !== id));
  },
  clear() {
    write(NONE);
  },
};

export const useCompare = () => useSyncExternalStore(subscribe, read, () => NONE);
