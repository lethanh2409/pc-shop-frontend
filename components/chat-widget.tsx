"use client";

import Link from "next/link";
import { Fragment, useEffect, useRef, useState } from "react";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { chatApi, type ChatProduct } from "@/lib/chat";
import { formatPrice } from "@/lib/catalog";
import { RemoteImage } from "./ui";

interface Message {
  role: "user" | "assistant";
  text: string;
  products?: ChatProduct[];
  error?: boolean;
}

interface ChatState {
  conversationId: string | null;
  messages: Message[];
}

const STORAGE_KEY = "pcshop.chat";
const GREETING: Message = {
  role: "assistant",
  text: "Xin chào! Mình là trợ lý ảo của PC Shop. Mình có thể tìm linh kiện, gợi ý cấu hình theo ngân sách, hoặc giải đáp về bảo hành, đổi trả, giao hàng.",
};
const SUGGESTIONS = ["Build PC gaming 25 triệu", "Card RTX nào dưới 10 triệu?", "Chính sách đổi trả thế nào?"];

/**
 * Saved per browser tab, so a page change or reload keeps the chat (the server keeps 30 minutes of context).
 * It belongs to the account that wrote it: the answers can quote that customer's orders, so the next
 * person to sign in on this tab must not see it. A guest's chat has no such data and follows them in.
 */
function loadState(owner: string): ChatState {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "null");
    if (saved?.owner === owner || saved?.owner === "") return { conversationId: saved.conversationId, messages: saved.messages };
  } catch {}
  return { conversationId: null, messages: [GREETING] };
}

/** Minimal, safe rendering of the bot's markdown: **bold** and "- " bullets. No HTML is injected. */
function RichText({ text }: { text: string }) {
  const bold = (line: string) =>
    line.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
      part.startsWith("**") && part.endsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> : <Fragment key={i}>{part}</Fragment>,
    );
  return (
    <div className="space-y-1">
      {text.split("\n").map((line, i) => {
        const bullet = line.match(/^\s*[-*•]\s+(.*)/);
        if (bullet) return <p key={i} className="pl-3 -indent-3">• {bold(bullet[1])}</p>;
        return line.trim() ? <p key={i}>{bold(line)}</p> : null;
      })}
    </div>
  );
}

export function ChatWidget() {
  const { status, user } = useAuth();
  const [open, setOpen] = useState(false);
  const owner = user?.username ?? "";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? "Đóng trợ lý ảo" : "Mở trợ lý ảo"}
        className="fixed bottom-5 right-5 z-50 grid h-14 w-14 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg transition hover:scale-105"
      >
        {open ? (
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
            <path d="M8.5 12h.01M12 12h.01M15.5 12h.01" strokeLinecap="round" strokeWidth="2.5" />
          </svg>
        )}
      </button>
      {/* Mounted while closed, so an answer on its way still arrives. The key gives each account its own chat. */}
      {status !== "loading" && <ChatPanel key={owner} owner={owner} open={open} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Only rendered in the browser, once the session is known. */
function ChatPanel({ owner, open, onClose }: { owner: string; open: boolean; onClose: () => void }) {
  const [state, setState] = useState<ChatState>(() => loadState(owner));
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ owner, ...state }));
    } catch {}
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [owner, state, open]);

  async function send(text: string) {
    const message = text.trim();
    if (!message || sending) return;
    setInput("");
    setSending(true);
    setState((s) => ({ ...s, messages: [...s.messages, { role: "user", text: message }] }));
    try {
      const res = await chatApi.send(message, state.conversationId);
      setState((s) => ({
        conversationId: res.conversationId,
        messages: [...s.messages, { role: "assistant", text: res.reply, products: res.products }],
      }));
    } catch (err) {
      const text =
        err instanceof ApiError && (err.status === 429 || err.status === 503)
          ? err.status === 503
            ? "Trợ lý ảo đang tạm tắt. Bạn vui lòng liên hệ hotline 1900 0000."
            : err.message
          : "Không gửi được tin nhắn. Bạn thử lại nhé.";
      setState((s) => ({ ...s, messages: [...s.messages, { role: "assistant", text, error: true }] }));
    } finally {
      setSending(false);
    }
  }

  function reset() {
    setState({ conversationId: null, messages: [GREETING] });
  }

  return (
    <>
      {open && (
        <section
          aria-label="Trợ lý ảo PC Shop"
          className="fixed bottom-24 right-5 z-50 flex h-[min(600px,calc(100vh-8rem))] w-[min(380px,calc(100vw-2.5rem))] flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl"
        >
          <header className="flex items-center justify-between bg-primary px-4 py-3 text-primary-foreground">
            <div>
              <p className="font-semibold">Trợ lý PC Shop</p>
              <p className="text-xs opacity-80">Trả lời bởi AI, có thể chưa chính xác</p>
            </div>
            <button type="button" onClick={reset} className="rounded-md px-2 py-1 text-xs hover:bg-white/15">
              Cuộc trò chuyện mới
            </button>
          </header>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto p-4 text-sm">
            {state.messages.map((m, i) => (
              <div key={i} className={m.role === "user" ? "flex justify-end" : "space-y-2"}>
                <div
                  className={
                    m.role === "user"
                      ? "max-w-[85%] break-words rounded-2xl rounded-br-sm bg-primary px-3 py-2 text-primary-foreground"
                      : `max-w-[90%] break-words rounded-2xl rounded-bl-sm px-3 py-2 ${m.error ? "bg-red-50 text-red-700" : "bg-surface-muted"}`
                  }
                >
                  {m.role === "assistant" ? <RichText text={m.text} /> : m.text}
                </div>
                {m.products && m.products.length > 0 && (
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {m.products.map((p) => (
                      <Link
                        key={p.id}
                        href={`/products/${p.slug}`}
                        onClick={onClose}
                        className="w-32 shrink-0 rounded-lg border border-border bg-surface p-2 hover:border-primary/50"
                      >
                        <RemoteImage src={p.thumbnail} alt={p.productName} className="aspect-square w-full rounded bg-white" />
                        <p className="mt-1 line-clamp-2 text-xs">{p.productName}</p>
                        <p className="text-xs font-semibold text-primary">{formatPrice(p.finalPrice)}</p>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {sending && <p className="text-xs text-muted">Trợ lý đang trả lời…</p>}
            {state.messages.length === 1 && (
              <div className="flex flex-wrap gap-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => send(s)}
                    className="rounded-full border border-border px-3 py-1 text-xs hover:border-primary hover:text-primary"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            className="flex gap-2 border-t border-border p-3"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={1000}
              placeholder="Nhập câu hỏi…"
              aria-label="Tin nhắn"
              className="flex-1 rounded-lg border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50"
            >
              Gửi
            </button>
          </form>
        </section>
      )}
    </>
  );
}
