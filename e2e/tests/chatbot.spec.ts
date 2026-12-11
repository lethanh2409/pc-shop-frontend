import { expect, test } from "@playwright/test";

// Chatbot widget against the fake LLM (e2e/mock-llm): the mock asks for the search_products tool,
// the backend runs it on the real catalog, the widget shows the answer and product cards.
test("chat assistant answers with product cards", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Mở trợ lý ảo" }).click();
  const chat = page.getByRole("dialog", { name: "Trợ lý ảo PC Shop" }).or(page.getByLabel("Trợ lý ảo PC Shop"));
  await expect(chat).toBeVisible();

  await chat.getByRole("textbox", { name: "Tin nhắn" }).fill("RTX 4060");
  await chat.getByRole("button", { name: "Gửi" }).click();

  await expect(chat.getByText(/\[mock\] Mình tìm thấy \d+ sản phẩm/)).toBeVisible();
  const card = chat.getByRole("link", { name: /RTX 4060/ }).first();
  await expect(card).toBeVisible();

  // A product card opens the product page and closes the chat
  await card.click();
  await expect(page).toHaveURL(/\/products\/.*rtx-4060/);
  await expect(page.getByRole("heading", { level: 1, name: /RTX 4060/ })).toBeVisible();
});
