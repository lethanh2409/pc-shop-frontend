import { expect, type Page } from "@playwright/test";

/** Accounts from the backend dev seed (R__dev_seed_data.sql), all with this password. */
export const PASSWORD = "Password@123";
export const ADMIN = "admin";
export const CUSTOMER = "customer";

/** Logs in through the real login form, then waits until the app has left /login. */
export async function login(page: Page, username: string, next = "/") {
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Tên đăng nhập").fill(username);
  await page.getByLabel("Mật khẩu", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

/** Empties the signed-in user's cart through the API, so a test never starts with leftovers. */
export async function clearCart(page: Page) {
  const status = await page.evaluate(async () => {
    const res = await fetch("/api/v1/cart", {
      method: "DELETE",
      headers: { Authorization: `Bearer ${localStorage.getItem("pcshop.accessToken")}` },
    });
    return res.status;
  });
  expect(status).toBeLessThan(300);
}
