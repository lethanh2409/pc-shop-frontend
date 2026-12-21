"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { formatPrice } from "@/lib/catalog";
import type { Product } from "@/lib/catalog";
import { askChat, CHAT_MAX_LENGTH } from "@/lib/chat";
import { RemoteImage } from "./ui";

interface Message {
  from: "me" | "bot";
  text: string;
  products?: Pick<Product, "id" | "slug" | "productName" | "thumbnail" | "finalPrice">[];
  failed?: boolean;
}

interface Session {
  conversationId: string | null;
  messages: Message[];
}

const EMPTY: Session = { conversationId: null, messages: [] };
const KEY = "pcshop.chat";
const SUGGESTIONS = ["Card màn hình tầm 10 triệu?", "Tư vấn PC chơi game khoảng 25 triệu", "Chính sách bảo hành thế nào?"];

/** Kept per tab and per account, so the next person to sign in doesn't see it. */
function load(owner: string): Session {
  try {
    const s = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
    if (s?.owner === owner && Array.isArray(s.messages)) return { conversationId: s.conversationId ?? null, messages: s.messages };
  } catch {}
  return EMPTY;
}

function save(owner: string, s: Session) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ owner, ...s }));
  } catch {}
}

const CHAT_ERROR: Record<number, string> = {
  // Either this visitor's limit or the shop's daily budget.
  429: "Trợ lý đang tạm hết lượt trả lời. Bạn thử lại sau ít phút hoặc gọi hotline 1900 0000 nhé.",
  503: "Trợ lý hiện chưa hoạt động. Bạn gọi hotline 1900 0000 để được tư vấn nhé.",
};

const noop = () => () => {};

export function ChatWidget() {
  // This boundary can hydrate after AuthProvider has already restored the session, so the
  // first client render must ignore `status` to match the server's empty HTML.
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  const { status, user } = useAuth();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  /** Once opened, the panel stays mounted: closing it must not lose an answer on its way. */
  const [opened, setOpened] = useState(false);

  if (!hydrated || status === "loading" || pathname.startsWith("/admin")) return null;
  const owner = user?.username ?? "";

  return (
    <>
      {opened && <ChatPanel key={owner} owner={owner} open={open} onClose={() => setOpen(false)} />}
      {!open && (
        <button
          type="button"
          onClick={() => {
            setOpened(true);
            setOpen(true);
          }}
          aria-label="Mở trợ lý tư vấn"
          title="Trợ lý tư vấn"
          className="fixed bottom-4 right-4 z-30 grid h-14 w-14 place-items-center rounded-full bg-primary text-primary-foreground shadow-xl transition hover:bg-primary-hover"
        >
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 12a8 8 0 0 1-8 8H4l2-3.2A8 8 0 1 1 21 12zM9 12h.01M13 12h.01M17 12h.01" />
          </svg>
        </button>
      )}
    </>
  );
}

function ChatPanel({ owner, open, onClose }: { owner: string; open: boolean; onClose: () => void }) {
  // Mounted only after a click, so sessionStorage is available.
  const [session, setSession] = useState<Session>(() => load(owner));
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  /** Bumped by "new chat": an answer to the old conversation is then dropped. */
  const epoch = useRef(0);

  useEffect(() => save(owner, session), [owner, session]);
  useEffect(() => {
    if (open) list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [open, session.messages.length, busy]);
  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);

  async function send(raw: string) {
    const message = raw.trim();
    if (!message || busy) return;
    const at = epoch.current;
    setText("");
    setBusy(true);
    setSession((s) => ({ ...s, messages: [...s.messages, { from: "me", text: message }] }));
    let answer: Message;
    let conversationId = session.conversationId;
    try {
      const r = await askChat(message, conversationId, owner !== "");
      conversationId = r.conversationId;
      answer = {
        from: "bot",
        text: r.reply,
        products: r.products.map(({ id, slug, productName, thumbnail, finalPrice }) => ({ id, slug, productName, thumbnail, finalPrice })),
      };
    } catch (err) {
      answer = { from: "bot", failed: true, text: (err instanceof ApiError && CHAT_ERROR[err.status]) || (err as Error).message };
    }
    if (at !== epoch.current) return;
    setSession((s) => ({ conversationId, messages: [...s.messages, answer] }));
    setBusy(false);
  }

  function reset() {
    epoch.current++;
    setSession(EMPTY);
    setBusy(false);
    input.current?.focus();
  }

  const onKeyDown = (e: KeyboardEvent) => {
    // isComposing: Enter that confirms a Vietnamese IME word must not send.
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send(text);
    }
  };

  return (
    <section
      hidden={!open}
      aria-label="Trợ lý tư vấn"
      onKeyDown={(e) => e.key === "Escape" && onClose()}
      className="fixed inset-x-2 bottom-2 z-50 flex h-[min(36rem,calc(100dvh-1rem))] flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl sm:inset-x-auto sm:bottom-4 sm:right-4 sm:w-96"
    >
      <header className="flex items-center gap-2 border-b border-border px-4 py-3">
        <h2 className="flex-1 font-semibold">Trợ lý tư vấn</h2>
        {session.messages.length > 0 && (
          <button type="button" onClick={reset} className="text-xs font-semibold text-muted hover:text-foreground">
            Trò chuyện mới
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-surface-muted hover:text-foreground"
        >
          ✕
        </button>
      </header>

      <div ref={list} className="flex-1 space-y-3 overflow-y-auto p-4 text-sm" aria-live="polite">
        {session.messages.length === 0 && (
          <div className="space-y-3">
            <p className="text-muted">
              Hỏi về sản phẩm, cấu hình PC, bảo hành, giao hàng{owner ? " hoặc đơn hàng của bạn" : ""}. Câu trả lời do AI tạo, có thể chưa chính xác.
            </p>
            {[...SUGGESTIONS, ...(owner ? ["Đơn gần nhất của mình tới đâu rồi?"] : [])].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => send(s)}
                className="block w-full rounded-xl border border-border px-3 py-2 text-left transition hover:border-primary hover:text-primary"
              >
                {s}
              </button>
            ))}
          </div>
        )}
        {session.messages.map((m, i) => (
          <div key={i} className={m.from === "me" ? "ml-auto w-fit max-w-[85%]" : "w-fit max-w-[92%]"}>
            <p
              className={`whitespace-pre-line break-words rounded-2xl px-3.5 py-2.5 leading-6 ${
                m.from === "me" ? "bg-primary text-primary-foreground" : m.failed ? "bg-danger/10 text-danger" : "bg-surface-muted"
              }`}
            >
              {m.from === "bot" ? bold(m.text) : m.text}
            </p>
            {!!m.products?.length && (
              <ul className="mt-2 space-y-1.5">
                {m.products.map((p) => (
                  <li key={p.id}>
                    <Link
                      href={`/products/${p.slug}`}
                      className="flex items-center gap-3 rounded-xl border border-border p-2 transition hover:border-primary/50"
                    >
                      <RemoteImage src={p.thumbnail} alt="" className="h-12 w-12 shrink-0 rounded-lg bg-white" />
                      <span className="min-w-0">
                        <span className="line-clamp-2 font-medium leading-5">{p.productName}</span>
                        <span className="font-bold text-primary tabular-nums">{formatPrice(p.finalPrice)}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
        {busy && <p className="w-fit animate-pulse rounded-2xl bg-surface-muted px-3.5 py-2.5 text-muted">Đang trả lời…</p>}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(text);
        }}
        className="flex items-end gap-2 border-t border-border p-3"
      >
        <textarea
          ref={input}
          rows={1}
          value={text}
          maxLength={CHAT_MAX_LENGTH}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Nhập câu hỏi…"
          aria-label="Câu hỏi"
          className="field-sizing-content max-h-28 min-h-11 min-w-0 flex-1 resize-none rounded-lg border border-border bg-surface px-3 py-2.5 text-sm outline-none focus:border-primary"
        />
        <button
          type="submit"
          disabled={busy || !text.trim()}
          className="h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
        >
          Gửi
        </button>
      </form>
    </section>
  );
}

/** The model writes **bold** now and then; everything else stays plain text. */
function bold(text: string): ReactNode {
  return text.split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part));
}
