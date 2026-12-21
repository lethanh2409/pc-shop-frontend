import { api } from "./api";
import { normalizeProduct } from "./catalog";
import type { Product } from "./catalog";

export const CHAT_MAX_LENGTH = 1000;

export interface ChatReply {
  conversationId: string;
  reply: string;
  /** Products named in the reply (up to 8). */
  products: Product[];
}

/**
 * Public; with a token the bot can also read the caller's own orders. An unknown
 * or expired conversationId is fine: the server opens a new one and returns its id.
 */
export async function askChat(message: string, conversationId: string | null, auth: boolean): Promise<ChatReply> {
  const r = await api<{ conversationId: string; reply: string; products?: unknown[] }>("/chat/messages", {
    method: "POST",
    body: { message, ...(conversationId ? { conversationId } : {}) },
    auth,
  });
  return { conversationId: r.conversationId, reply: r.reply ?? "", products: (r.products ?? []).map(normalizeProduct) };
}
