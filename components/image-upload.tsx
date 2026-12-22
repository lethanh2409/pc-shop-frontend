"use client";

import { useRef, useState } from "react";
import { ACCEPT_ATTR, isCustomerUpload, uploadImage } from "@/lib/upload";
import type { UploadPurpose } from "@/lib/upload";
import { RemoteImage, Spinner } from "./ui";

function useUploader(purpose: UploadPurpose) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const upload = async (files: File[]) => {
    setBusy(true);
    setError(null);
    const urls: string[] = [];
    try {
      for (const f of files) urls.push(await uploadImage(f, purpose));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
    return urls;
  };
  return { busy, error, setError, upload };
}

/** Paste an existing (Cloudinary) URL — fallback when uploads aren't configured. */
function UrlPaste({ onAdd, disabled }: { onAdd: (url: string) => void; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="self-start text-xs font-medium text-muted underline hover:text-foreground">
        hoặc dán URL ảnh
      </button>
    );
  }
  const add = () => {
    const v = value.trim();
    if (/^https?:\/\//i.test(v)) {
      onAdd(v);
      setValue("");
      setOpen(false);
    }
  };
  return (
    <div className="flex w-full gap-2">
      <input
        autoFocus
        type="url"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), add())}
        placeholder="https://res.cloudinary.com/…"
        className="h-9 min-w-0 flex-1 rounded-lg border border-border bg-surface px-3 text-sm outline-none focus:border-primary"
      />
      <button type="button" onClick={add} disabled={disabled} className="h-9 rounded-lg bg-surface-muted px-3 text-sm font-semibold hover:bg-border">
        Thêm
      </button>
    </div>
  );
}

export function ImageInput({
  label,
  value,
  onChange,
  purpose,
  error,
  aspect = "aspect-square",
}: {
  label: string;
  value: string;
  onChange: (url: string) => void;
  purpose: UploadPurpose;
  error?: string;
  aspect?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const up = useUploader(purpose);
  const shownError = up.error ?? error;

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium">{label}</span>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={up.busy}
          className={`relative grid w-28 place-items-center overflow-hidden rounded-lg border-2 border-dashed bg-surface-muted/50 text-muted transition hover:border-primary hover:text-primary ${aspect} ${
            shownError ? "border-danger" : "border-border"
          }`}
          aria-label={value ? "Đổi ảnh" : "Tải ảnh lên"}
        >
          {value ? <RemoteImage src={value} alt={label} sizes="256px" className="absolute inset-0 h-full w-full bg-white" /> : <span className="text-2xl">+</span>}
          {up.busy && (
            <span className="absolute inset-0 grid place-items-center bg-surface/80">
              <Spinner className="h-5 w-5" />
            </span>
          )}
        </button>
        <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={up.busy}
            className="rounded-lg border border-border bg-surface px-3 py-1.5 text-sm font-semibold hover:bg-surface-muted disabled:opacity-50"
          >
            {value ? "Đổi ảnh" : "Tải ảnh lên"}
          </button>
          {value && (
            <button type="button" onClick={() => onChange("")} className="text-xs font-medium text-danger hover:underline">
              Bỏ ảnh
            </button>
          )}
          <UrlPaste onAdd={onChange} disabled={up.busy} />
        </div>
      </div>
      <input
        ref={input}
        type="file"
        accept={ACCEPT_ATTR}
        hidden
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          const [url] = await up.upload([file]);
          if (url) onChange(url);
        }}
      />
      {shownError ? <p className="text-sm text-danger">{shownError}</p> : <p className="text-xs text-muted">JPG, PNG, WEBP · tối đa 10 MB</p>}
    </div>
  );
}

export function ImageListInput({
  label,
  value,
  onChange,
  purpose,
  max,
  error,
}: {
  label: string;
  value: string[];
  onChange: (urls: string[]) => void;
  purpose: UploadPurpose;
  max: number;
  error?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const up = useUploader(purpose);
  const room = max - value.length;
  const shownError = up.error ?? error;

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium">
        {label} <span className="font-normal text-muted">({value.length}/{max})</span>
      </span>
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
        {value.map((url, i) => (
          <div key={url + i} className="group relative aspect-square overflow-hidden rounded-lg border border-border bg-white">
            <RemoteImage src={url} alt={`Ảnh ${i + 1}`} className="h-full w-full" />
            <button
              type="button"
              onClick={() => onChange(value.filter((_, k) => k !== i))}
              aria-label={`Xoá ảnh ${i + 1}`}
              className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-ink/70 text-xs text-white opacity-0 transition group-hover:opacity-100 focus:opacity-100"
            >
              ✕
            </button>
          </div>
        ))}
        {room > 0 && (
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={up.busy}
            className="grid aspect-square place-items-center rounded-lg border-2 border-dashed border-border bg-surface-muted/50 text-2xl text-muted transition hover:border-primary hover:text-primary"
            aria-label="Thêm ảnh"
          >
            {up.busy ? <Spinner className="h-5 w-5" /> : "+"}
          </button>
        )}
      </div>
      {room > 0 && !isCustomerUpload(purpose) && <UrlPaste onAdd={(u) => onChange([...value, u])} disabled={up.busy} />}
      <input
        ref={input}
        type="file"
        accept={ACCEPT_ATTR}
        multiple
        hidden
        onChange={async (e) => {
          const files = Array.from(e.target.files ?? []).slice(0, room);
          e.target.value = "";
          if (!files.length) return;
          const urls = await up.upload(files);
          if (urls.length) onChange([...value, ...urls]);
        }}
      />
      {shownError && <p className="text-sm text-danger">{shownError}</p>}
    </div>
  );
}
