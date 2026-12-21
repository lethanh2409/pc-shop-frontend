import { describe, expect, it } from "vitest";
import { discountPercent, normalizeProduct, qs } from "../catalog";
import { estimateShipping, FREE_SHIP_THRESHOLD, SHIPPING_FEE } from "../shop";

describe("normalizeProduct", () => {
  it("ignores a 'discount' that is not lower than the price", () => {
    const p = normalizeProduct({ id: 1, productName: "SSD", slug: "ssd", price: 1_000_000, discountPrice: 1_200_000 });
    expect(p.discountPrice).toBeNull();
    expect(p.finalPrice).toBe(1_000_000);
  });

  it("uses the first image as thumbnail when none is set", () => {
    const p = normalizeProduct({ id: 1, slug: "x", price: 1, imageUrls: ["https://img/a.png", "https://img/b.png"] });
    expect(p.thumbnail).toBe("https://img/a.png");
  });
});

describe("discountPercent", () => {
  it("rounds to a whole percent", () => {
    const p = normalizeProduct({ id: 1, slug: "x", price: 3_000_000, discountPrice: 2_000_000 });
    expect(discountPercent(p)).toBe(33);
  });
});

describe("qs", () => {
  it("leaves out empty values and encodes the rest", () => {
    expect(qs({ keyword: "ryzen 5", categoryId: "", brandId: null, page: 0 })).toBe("?keyword=ryzen+5&page=0");
    expect(qs({})).toBe("");
  });
});

describe("estimateShipping (same rule as the backend's app.order.*)", () => {
  it.each([
    [0, 0],
    [FREE_SHIP_THRESHOLD - 1, SHIPPING_FEE],
    [FREE_SHIP_THRESHOLD, 0],
  ])("subtotal %i → fee %i", (subtotal, fee) => {
    expect(estimateShipping(subtotal)).toBe(fee);
  });
});
