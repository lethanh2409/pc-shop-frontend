"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Alert } from "@/components/ui";

export function Table({ children, loading }: { children: ReactNode; loading?: boolean }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-surface">
      <table className={`w-full text-sm ${loading ? "opacity-50" : ""}`}>{children}</table>
      {loading && <div className="h-40 animate-pulse bg-surface-muted/50" />}
    </div>
  );
}

export function Th({ children, className = "" }: { children?: ReactNode; className?: string }) {
  return (
    <th
      className={`border-b border-border bg-surface-muted/60 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-muted ${className}`}
    >
      {children}
    </th>
  );
}

export function Td({ children, className = "" }: { children?: ReactNode; className?: string }) {
  return <td className={`border-b border-border px-4 py-3 align-middle ${className}`}>{children}</td>;
}

export function RowActions({
  onEdit,
  editHref,
  active,
  onToggle,
  extra,
}: {
  onEdit?: () => void;
  editHref?: string;
  active: boolean;
  onToggle: () => void;
  extra?: ReactNode;
}) {
  const btn = "rounded-md px-2.5 py-1.5 text-xs font-semibold transition";
  return (
    <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
      {extra}
      {editHref ? (
        <Link href={editHref} className={`${btn} bg-surface-muted hover:bg-border`}>
          Sửa
        </Link>
      ) : (
        <button onClick={onEdit} className={`${btn} bg-surface-muted hover:bg-border`}>
          Sửa
        </button>
      )}
      <button
        onClick={onToggle}
        className={`${btn} ${active ? "text-danger hover:bg-danger/10" : "text-success hover:bg-success/10"}`}
      >
        {active ? "Ẩn" : "Hiện"}
      </button>
    </div>
  );
}

/** Small auto-dismissing banner for action results. */
export function useNotice() {
  const [notice, setNotice] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const show = useCallback((kind: "success" | "error", text: string) => {
    setNotice({ kind, text });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setNotice(null), kind === "error" ? 8000 : 3500);
  }, []);
  const node = notice ? (
    <div className="mb-4">
      <Alert kind={notice.kind}>{notice.text}</Alert>
    </div>
  ) : null;
  return { show, node };
}
