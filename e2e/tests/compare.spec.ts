import { expect, test } from "@playwright/test";

// Compare: add two graphics cards from the catalog, open the compare page, see specs side by side.
test("compares two graphics cards side by side", async ({ page }) => {
  await page.goto("/products");
  // The header has its own search box: use the one in the catalog sidebar
  const main = page.getByRole("main");
  await main.getByRole("searchbox", { name: "Tìm sản phẩm" }).fill("RTX 4060");
  await main.getByRole("button", { name: "Tìm", exact: true }).click();
  const compareButtons = page.getByRole("button", { name: "Thêm vào so sánh" });
  await expect(compareButtons.nth(1)).toBeVisible();

  const names = page.getByRole("heading", { level: 3, name: /RTX 4060/ });
  const first = (await names.nth(0).textContent())!.trim();
  const second = (await names.nth(1).textContent())!.trim();
  await compareButtons.nth(0).click();
  await compareButtons.nth(0).click(); // the first button now reads "Bỏ khỏi so sánh", so nth(0) is the next card

  await expect(page.getByText("So sánh (2/4)")).toBeVisible();
  await page.getByRole("link", { name: "So sánh ngay" }).click();

  await expect(page).toHaveURL(/\/compare\?ids=\d+,\d+/);
  await expect(page.getByText(first).first()).toBeVisible();
  await expect(page.getByText(second).first()).toBeVisible();
  // Both cards share the GPU spec rows
  await expect(page.getByRole("rowheader", { name: /vram/i }).first()).toBeVisible();
});
