import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { chatApi } from "@/lib/chat";
import { ChatWidget } from "../chat-widget";

type Auth = { status: "loading" | "authenticated" | "guest"; user: { username: string } | null };
const LOADING: Auth = { status: "loading", user: null };
const GUEST: Auth = { status: "guest", user: null };
const account = (username: string): Auth => ({ status: "authenticated", user: { username } });

// Who is using the tab; the tests change it and render again.
let auth: Auth;
vi.mock("@/lib/auth-context", () => ({ useAuth: () => auth }));
vi.mock("@/lib/chat", () => ({ chatApi: { send: vi.fn() } }));

const QUESTION = "Đơn của mình tới đâu rồi?";
const ANSWER = "Đơn #53 đang được giao.";

async function ask() {
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Mở trợ lý ảo" }));
  await user.type(screen.getByRole("textbox", { name: "Tin nhắn" }), QUESTION);
  await user.click(screen.getByRole("button", { name: "Gửi" }));
  expect(await screen.findByText(ANSWER)).toBeInTheDocument();
}

const open = () => userEvent.click(screen.getByRole("button", { name: "Mở trợ lý ảo" }));

beforeEach(() => {
  sessionStorage.clear();
  Element.prototype.scrollTo = vi.fn(); // not in jsdom
  vi.mocked(chatApi.send).mockResolvedValue({ conversationId: "c1", reply: ANSWER, products: [] });
});

describe("ChatWidget history", () => {
  it.each([
    ["another account", account("binh")],
    ["a guest, after signing out", GUEST],
  ])("is not shown to %s on the same tab", async (_, next) => {
    auth = account("an");
    const { rerender } = render(<ChatWidget />);
    await ask();

    auth = next;
    rerender(<ChatWidget />);

    expect(screen.getByText(/Xin chào! Mình là trợ lý ảo/)).toBeInTheDocument();
    expect(screen.queryByText(QUESTION)).not.toBeInTheDocument();
    expect(screen.queryByText(ANSWER)).not.toBeInTheDocument();
    expect(sessionStorage.getItem("pcshop.chat")).not.toContain("#53");
  });

  it("is not shown to another account after a reload", async () => {
    auth = account("an");
    const { unmount } = render(<ChatWidget />);
    await ask();
    unmount();

    auth = account("binh");
    render(<ChatWidget />);
    await open();

    expect(screen.queryByText(ANSWER)).not.toBeInTheDocument();
  });

  it("comes back for the same account after a reload, once the session is known", async () => {
    auth = account("an");
    const { unmount } = render(<ChatWidget />);
    await ask();
    unmount();

    auth = LOADING;
    const { rerender } = render(<ChatWidget />);
    await open();
    auth = account("an");
    rerender(<ChatWidget />);

    expect(screen.getByText(QUESTION)).toBeInTheDocument();
    expect(screen.getByText(ANSWER)).toBeInTheDocument();
  });

  it("follows a guest into the account they sign in to", async () => {
    auth = GUEST;
    const { rerender } = render(<ChatWidget />);
    await ask();

    auth = account("an");
    rerender(<ChatWidget />);

    expect(screen.getByText(QUESTION)).toBeInTheDocument();
  });
});
