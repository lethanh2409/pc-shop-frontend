import { expect, test } from "@playwright/test";

// Budget recommender: pick a use case and a budget, get a compatible build within budget,
// then open it in the PC builder.
test("recommends a gaming build for 30 million and opens it in the builder", async ({ page }) => {
  await page.goto("/build/recommend");
  await expect(page.getByRole("heading", { name: "Gợi ý cấu hình theo ngân sách" })).toBeVisible();

  await page.getByText("Chơi game", { exact: false }).first().click();
  await page.getByRole("button", { name: "30 tr", exact: true }).click();
  await expect(page.getByLabel("Ngân sách (triệu đồng)")).toHaveValue("30");
  await page.getByRole("button", { name: "Gợi ý cấu hình" }).click();

  const parts = page.getByRole("region", { name: "Cấu hình chơi game 30 triệu" });
  await expect(parts).toBeVisible();
  // A gaming build has every slot: CPU, mainboard, RAM, GPU, storage, PSU, case (+ cooler)
  for (const slot of ["Bộ vi xử lý (CPU)", "Bo mạch chủ", "RAM", "Card đồ hoạ (VGA)", "Nguồn (PSU)", "Vỏ case"]) {
    await expect(parts.getByText(slot, { exact: true })).toBeVisible();
  }
  await expect(page.getByText("Tương thích", { exact: true })).toBeVisible();

  // The parts together stay within the budget
  const prices = await parts.getByRole("listitem").getByText(/₫$/).allTextContents();
  const total = prices.reduce((sum, p) => sum + Number(p.replace(/\D/g, "")), 0);
  expect(total).toBeGreaterThan(0);
  expect(total).toBeLessThanOrEqual(30_000_000);

  await page.getByRole("button", { name: "Dùng cấu hình này" }).click();
  await expect(page).toHaveURL(/\/build(\/\d+)?(\?.*)?$/);
});
