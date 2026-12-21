import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { normalizeProduct } from "@/lib/catalog";
import type { Comparison } from "@/lib/compare";
import { CompareTable } from "../compare-table";

const comparison: Comparison = {
  products: [
    normalizeProduct({ id: 1, productName: "Ryzen 5 7600", slug: "r5", price: 5_000_000, brandName: "AMD" }),
    normalizeProduct({
      id: 2,
      productName: "Ryzen 7 7700",
      slug: "r7",
      price: 8_000_000,
      status: "OUT_OF_STOCK",
      brandName: "AMD",
    }),
  ],
  specs: [
    { specTemplateId: 10, specKey: "socket", values: ["AM5", "AM5"], different: false },
    { specTemplateId: 11, specKey: "cores", unit: "nhân", values: ["6", "8"], different: true },
    { specTemplateId: 12, specKey: "iGPU", values: ["Radeon", null], different: true },
  ],
};

describe("CompareTable", () => {
  it("shows one column per product and one row per spec", () => {
    render(<CompareTable comparison={comparison} />);

    expect(screen.getByRole("columnheader", { name: /Ryzen 5 7600/ })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: /Ryzen 7 7700/ })).toBeInTheDocument();
    const cores = screen.getByRole("row", { name: /cores/ });
    expect(within(cores).getAllByRole("cell").map((c) => c.textContent)).toEqual(["6 nhân", "8 nhân"]);
    // A product without the spec shows a dash, not an empty cell
    expect(within(screen.getByRole("row", { name: /iGPU/ })).getAllByRole("cell")[1]).toHaveTextContent("—");
  });

  it("marks the cheapest product and the one that is sold out", () => {
    render(<CompareTable comparison={comparison} />);

    expect(within(screen.getByRole("columnheader", { name: /Ryzen 5/ })).getByText("Rẻ nhất")).toBeInTheDocument();
    expect(within(screen.getByRole("columnheader", { name: /Ryzen 7/ })).getByText("Hết hàng")).toBeInTheDocument();
  });

  it("hides identical rows when 'only differences' is ticked", async () => {
    const user = userEvent.setup();
    render(<CompareTable comparison={comparison} />);
    expect(screen.getByRole("row", { name: /socket/ })).toBeInTheDocument();

    await user.click(screen.getByRole("checkbox", { name: "Chỉ hiện điểm khác nhau" }));

    expect(screen.queryByRole("row", { name: /socket/ })).not.toBeInTheDocument();
    expect(screen.getByRole("row", { name: /cores/ })).toBeInTheDocument();
  });

  it("calls onRemove with the product id", async () => {
    const onRemove = vi.fn();
    const user = userEvent.setup();
    render(<CompareTable comparison={comparison} onRemove={onRemove} />);

    await user.click(screen.getByRole("button", { name: "Bỏ Ryzen 7 7700 khỏi so sánh" }));

    expect(onRemove).toHaveBeenCalledWith(2);
  });
});
