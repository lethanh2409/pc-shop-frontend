import { expect, test } from "@playwright/test";
import { clearCart, CUSTOMER, login } from "./helpers";

// Main buying path: search -> product page -> cart -> checkout with cash on delivery -> order page.
test("customer buys a product with COD", async ({ page }) => {
  await login(page, CUSTOMER);
  await clearCart(page);

  // Browse: search the catalog and open a product
  await page.goto("/products");
  // The header has its own search box: use the one in the catalog sidebar
  const main = page.getByRole("main");
  await main.getByRole("searchbox", { name: "Tìm sản phẩm" }).fill("RTX 4060");
  await main.getByRole("button", { name: "Tìm", exact: true }).click();
  const firstProduct = page.getByRole("link").filter({ has: page.getByRole("heading", { name: /RTX 4060/ }) }).first();
  await expect(firstProduct).toBeVisible();
  const productName = (await firstProduct.getByRole("heading").textContent())!.trim();
  await firstProduct.click();
  await expect(page.getByRole("heading", { level: 1, name: productName })).toBeVisible();

  // Add 2 to the cart
  await page.getByRole("button", { name: "Tăng" }).click();
  await expect(page.getByRole("textbox", { name: "Số lượng" })).toHaveValue("2");
  await page.getByRole("button", { name: "Thêm vào giỏ" }).click();

  // Cart shows the product with quantity 2
  await page.goto("/cart");
  await expect(page.getByRole("heading", { level: 1, name: /Giỏ hàng/ })).toContainText("(2)");
  await expect(page.getByRole("link", { name: productName })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Số lượng" })).toHaveValue("2");
  await page.getByRole("link", { name: "Tiến hành đặt hàng" }).click();

  // Checkout: shipping address (create one if this account has none yet), then COD
  await expect(page.getByRole("heading", { name: "Thanh toán", level: 1 })).toBeVisible();
  const addressGroup = page.getByRole("radiogroup", { name: "Địa chỉ giao hàng" });
  const receiver = page.getByLabel("Họ tên người nhận");
  await expect(addressGroup.or(receiver)).toBeVisible();
  if (await receiver.isVisible()) {
    await receiver.fill("Nguyễn Văn An");
    await page.getByLabel("Số điện thoại").fill("0900000002");
    await page.getByLabel("Tỉnh / Thành phố").fill("TP. Hồ Chí Minh");
    await page.getByLabel("Phường / Xã").fill("Phường Bến Thành");
    await page.getByLabel("Số nhà, tên đường").fill("12 Lê Lợi");
    await page.getByRole("button", { name: "Thêm địa chỉ", exact: true }).click();
    await expect(addressGroup).toBeVisible();
  }
  await page.getByRole("radio", { name: /Thanh toán khi nhận hàng/ }).check();
  await expect(page.getByRole("heading", { name: "Đơn hàng (2 sản phẩm)" })).toBeVisible();
  await page.getByRole("button", { name: "Đặt hàng", exact: true }).click();

  // Order page: success banner, the product, and the order is in "my orders"
  await expect(page).toHaveURL(/\/orders\/\d+\?placed=1/);
  await expect(page.getByText("Đặt hàng thành công!")).toBeVisible();
  await expect(page.getByText(productName).first()).toBeVisible();
  const orderId = page.url().match(/\/orders\/(\d+)/)![1];

  // The cart is empty after ordering
  await page.goto("/cart");
  await expect(page.getByText(productName)).toHaveCount(0);

  await page.goto("/orders");
  await expect(page.locator(`a[href="/orders/${orderId}"]`).first()).toBeVisible();
});
