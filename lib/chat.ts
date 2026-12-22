import { api, tokenStore } from "./api";

export interface ChatProduct {
  id: number;
  productName: string;
  slug: string;
  thumbnail: string | null;
  finalPrice: number;
}

export interface ChatReply {
  conversationId: string;
  reply: string;
  products: ChatProduct[];
}

/**
 * POST /chat/messages. Sends the token when the user is logged in (the bot can then look up
 * their orders); guests chat without one.
 */
export const chatApi = {
  send: (message: string, conversationId: string | null, signal?: AbortSignal) =>
    api<ChatReply>("/chat/messages", {
      method: "POST",
      body: { message, conversationId },
      auth: Boolean(tokenStore.access),
      signal,
    }),
};
