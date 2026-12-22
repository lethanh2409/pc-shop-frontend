import { expect, test } from "@playwright/test";
import { ADMIN, CUSTOMER, login } from "./helpers";

test("admin logs in and reaches the dashboard", async ({ page }) => {
  await login(page, ADMIN, "/admin");
  await expect(page).toHaveURL(/\/admin$/);
  // Admin sidebar links (the storefront header also has a "Sản phẩm" link, so match by href)
  await expect(page.locator('a[href="/admin/orders"]').first()).toBeVisible();

  await page.locator('a[href="/admin/products"]').first().click();
  await expect(page).toHaveURL(/\/admin\/products/);
  await expect(page.getByRole("table")).toBeVisible();
});

test("wrong password shows an error", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Tên đăng nhập").fill(ADMIN);
  await page.getByLabel("Mật khẩu", { exact: true }).fill("wrong-password");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page.getByText("Tên đăng nhập hoặc mật khẩu không đúng.")).toBeVisible();
});

test("a customer cannot open the admin area", async ({ page }) => {
  await login(page, CUSTOMER);
  await page.goto("/admin");
  // The admin shell answers 403 for a signed-in non-admin (the API would reject the calls anyway)
  await expect(page.getByText("403", { exact: true })).toBeVisible();
  await expect(page.locator('a[href="/admin/products"]')).toHaveCount(0);
});
