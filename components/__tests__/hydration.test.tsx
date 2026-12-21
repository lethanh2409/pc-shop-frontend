import { render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { renderToString } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Product } from "@/lib/catalog";
import type { CompareItem } from "@/lib/compare";
import { CompareBar } from "../compare-bar";
import { CompareButton } from "../compare-button";
import { EmailVerifyBanner } from "../email-verify-banner";
import { StockAlertButton } from "../stock-alert-button";

// The server knows neither the session nor localStorage. In the browser the providers read both
// before the Suspense boundary around these components hydrates.
let status: string;
let user: { email: string; emailVerified: boolean } | null;
let items: CompareItem[];
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => "/" }));
vi.mock("@/lib/auth-context", () => ({ useAuth: () => ({ status, user }) }));
vi.mock("@/lib/compare-context", () => ({
  useCompare: () => ({ items, has: (id: number) => items.some((i) => i.id === id), add: vi.fn(), remove: vi.fn(), clear: vi.fn() }),
}));

const picked: CompareItem = { id: 1, slug: "r5", productName: "Ryzen 5 7600" };

function hydrateLate(ui: ReactElement, signedIn: typeof user = null) {
  status = "loading";
  user = null;
  items = [];
  const container = document.body.appendChild(document.createElement("div"));
  container.innerHTML = renderToString(ui);
  status = signedIn ? "authenticated" : "guest";
  user = signedIn;
  items = [picked];
  render(ui, { container, hydrate: true, onRecoverableError });
}

/** React threw the server HTML away. */
const onRecoverableError = vi.fn();
/** React kept the server HTML although an attribute differs. */
const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
beforeEach(() => vi.clearAllMocks());

function expectNoMismatch() {
  expect(onRecoverableError).not.toHaveBeenCalled();
  expect(consoleError).not.toHaveBeenCalled();
}

describe("hydrating after the providers have loaded", () => {
  it("leaves the stock alert button usable for a guest", () => {
    hydrateLate(<StockAlertButton productId={4} onBackInStock={vi.fn()} />);

    expect(screen.getByRole("button", { name: "Báo khi có hàng" })).toBeEnabled();
    expectNoMismatch();
  });

  it("shows a product that is already picked for comparison", () => {
    hydrateLate(<CompareButton product={picked as Product} variant="full" />);

    expect(screen.getByRole("button", { name: "Đang so sánh" })).toHaveAttribute("aria-pressed", "true");
    expectNoMismatch();
  });

  it("shows the compare bar", () => {
    hydrateLate(<CompareBar />);

    expect(screen.getByText("So sánh (1/4)")).toBeInTheDocument();
    expectNoMismatch();
  });

  it("asks a customer to verify their email", () => {
    hydrateLate(<EmailVerifyBanner />, { email: "khach@example.com", emailVerified: false });

    expect(screen.getByText("khach@example.com")).toBeInTheDocument();
    expectNoMismatch();
  });
});
