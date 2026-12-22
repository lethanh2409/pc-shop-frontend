import Image from "next/image";
import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-extrabold tracking-tight ${className}`}>
      <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary text-primary-foreground">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="4" width="18" height="12" rx="2" />
          <path d="M8 20h8M12 16v4" strokeLinecap="round" />
        </svg>
      </span>
      <span className="text-xl">
        PC<span className="text-primary">Shop</span>
      </span>
    </span>
  );
}

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
}

export function Field({ label, error, hint, id, className = "", ...props }: FieldProps) {
  const inputId = id ?? props.name;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-sm font-medium">
        {label}
        {props.required && <span className="text-primary"> *</span>}
      </label>
      <input
        id={inputId}
        aria-invalid={!!error}
        aria-describedby={error ? `${inputId}-error` : undefined}
        className={`h-11 rounded-lg border bg-surface px-3.5 text-[15px] outline-none transition
          placeholder:text-muted/70 focus:border-primary focus:ring-4 focus:ring-primary/15
          ${error ? "border-danger" : "border-border"} ${className}`}
        {...props}
      />
      {error ? (
        <p id={`${inputId}-error`} className="text-sm text-danger">
          {error}
        </p>
      ) : (
        hint && <p className="text-xs text-muted">{hint}</p>
      )}
    </div>
  );
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  loading?: boolean;
  variant?: "primary" | "outline";
}

export function Button({ loading, variant = "primary", children, className = "", disabled, ...props }: ButtonProps) {
  const styles =
    variant === "primary"
      ? "bg-primary text-primary-foreground hover:bg-primary-hover"
      : "border border-border bg-surface hover:bg-surface-muted";
  return (
    <button
      disabled={disabled || loading}
      className={`inline-flex h-11 items-center justify-center gap-2 rounded-lg px-5 font-semibold transition
        disabled:cursor-not-allowed disabled:opacity-60 ${styles} ${className}`}
      {...props}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
}

export function Spinner({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={`animate-spin ${className}`} viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity=".25" strokeWidth="4" />
      <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

export function Alert({ kind = "error", children }: { kind?: "error" | "success"; children: ReactNode }) {
  const styles =
    kind === "error"
      ? "border-danger/30 bg-danger/10 text-danger"
      : "border-success/30 bg-success/10 text-success";
  return (
    <div role="alert" className={`rounded-lg border px-4 py-3 text-sm ${styles}`}>
      {children}
    </div>
  );
}

const controlClass = (error?: string) =>
  `rounded-lg border bg-surface px-3.5 text-[15px] outline-none transition placeholder:text-muted/70
   focus:border-primary focus:ring-4 focus:ring-primary/15 ${error ? "border-danger" : "border-border"}`;

function FieldShell({
  id,
  label,
  error,
  hint,
  required,
  children,
}: {
  id?: string;
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
        {required && <span className="text-primary"> *</span>}
      </label>
      {children}
      {error ? <p className="text-sm text-danger">{error}</p> : hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  error?: string;
  hint?: string;
}

export function SelectField({ label, error, hint, id, className = "", children, ...props }: SelectProps) {
  const selectId = id ?? props.name;
  return (
    <FieldShell id={selectId} label={label} error={error} hint={hint} required={props.required}>
      <select id={selectId} aria-invalid={!!error} className={`h-11 ${controlClass(error)} ${className}`} {...props}>
        {children}
      </select>
    </FieldShell>
  );
}

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  error?: string;
  hint?: string;
}

export function TextareaField({ label, error, hint, id, className = "", ...props }: TextareaProps) {
  const areaId = id ?? props.name;
  return (
    <FieldShell id={areaId} label={label} error={error} hint={hint} required={props.required}>
      <textarea id={areaId} aria-invalid={!!error} className={`py-2.5 ${controlClass(error)} ${className}`} {...props} />
    </FieldShell>
  );
}

const STATUS_STYLE: Record<string, [string, string]> = {
  ACTIVE: ["Đang bán", "bg-success/10 text-success"],
  INACTIVE: ["Đã ẩn", "bg-muted/15 text-muted"],
  OUT_OF_STOCK: ["Hết hàng", "bg-amber-500/15 text-amber-600 dark:text-amber-400"],
};

export function StatusBadge({ status, activeLabel }: { status?: string; activeLabel?: string }) {
  const [label, cls] = STATUS_STYLE[status ?? ""] ?? [status ?? "—", "bg-muted/15 text-muted"];
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${cls}`}>
      {status === "ACTIVE" && activeLabel ? activeLabel : label}
    </span>
  );
}

export function Pagination({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;
  // Window of page numbers around the current page.
  const start = Math.max(0, Math.min(page - 2, totalPages - 5));
  const pages = Array.from({ length: Math.min(5, totalPages) }, (_, i) => start + i);
  const btn = "grid h-9 min-w-9 place-items-center rounded-lg border px-2 text-sm font-medium transition";
  return (
    <nav className="flex items-center justify-center gap-1.5" aria-label="Phân trang">
      <button
        className={`${btn} border-border bg-surface hover:bg-surface-muted disabled:opacity-40`}
        disabled={page === 0}
        onClick={() => onChange(page - 1)}
        aria-label="Trang trước"
      >
        ‹
      </button>
      {pages.map((p) => (
        <button
          key={p}
          onClick={() => onChange(p)}
          aria-current={p === page ? "page" : undefined}
          className={`${btn} ${
            p === page
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-surface hover:bg-surface-muted"
          }`}
        >
          {p + 1}
        </button>
      ))}
      <button
        className={`${btn} border-border bg-surface hover:bg-surface-muted disabled:opacity-40`}
        disabled={page >= totalPages - 1}
        onClick={() => onChange(page + 1)}
        aria-label="Trang sau"
      >
        ›
      </button>
    </nav>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-border bg-surface px-4 py-12 text-center text-sm text-muted">
      {children}
    </div>
  );
}

/** Image from an arbitrary admin-entered URL, with a neutral placeholder. */
/**
 * Remote (Cloudinary) image through next/image: responsive `srcset` sized by
 * `sizes`, lazy by default, resized/re-encoded by lib/image-loader.
 * `width`/`height` only give the browser an aspect ratio to reserve space
 * (no layout shift); the CSS classes still decide the rendered size.
 */
export function RemoteImage({
  src,
  alt,
  className = "",
  sizes = "96px",
  priority = false,
}: {
  src?: string | null;
  alt: string;
  className?: string;
  /** Rendered width per breakpoint, e.g. "(min-width: 768px) 50vw, 100vw". Picks the srcset candidate. */
  sizes?: string;
  /** Above-the-fold / LCP image: load eagerly with high fetch priority. */
  priority?: boolean;
}) {
  if (!src) {
    return (
      <div className={`grid place-items-center bg-surface-muted text-muted ${className}`} aria-label={alt}>
        <svg viewBox="0 0 24 24" className="h-1/3 w-1/3 max-h-10 max-w-10" fill="none" stroke="currentColor" strokeWidth="1.5">
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <circle cx="9" cy="10" r="2" />
          <path d="m21 16-5-5-9 9" />
        </svg>
      </div>
    );
  }
  return (
    <Image
      src={src}
      alt={alt}
      width={800}
      height={800}
      sizes={sizes}
      // blob: previews (image upload) cannot go through a loader
      unoptimized={src.startsWith("blob:") || src.startsWith("data:")}
      {...(priority ? { loading: "eager" as const, fetchPriority: "high" as const } : {})}
      className={`object-contain ${className}`}
    />
  );
}
