import { expect, test } from "@playwright/test";

/** Signed-in routes send logged-out visitors to /login and remember where they were going. */
const PRIVATE = ["/feed", "/gps", "/search", "/pings", "/settings", "/onair", "/u/someone", "/post/1"];

for (const path of PRIVATE) {
  test(`${path} redirects to login when logged out`, async ({ page }) => {
    await page.goto(path);
    const url = new URL(page.url());
    expect(url.pathname).toBe("/login");
    expect(url.searchParams.get("next")).toBe(path);
    await expect(page.locator('input[name="email"]')).toBeVisible();
  });
}

test("/control never shows the admin panel to a logged-out visitor", async ({ page }) => {
  // Today: redirect to /login. A plain 404 (security review S-12) is also acceptable.
  const res = await page.goto("/control");
  const path = new URL(page.url()).pathname;
  expect(path === "/login" || res?.status() === 404).toBe(true);
  await expect(page.getByText(/Control\s*room/i)).toHaveCount(0);
  await expect(page.getByText("Admin passcode")).toHaveCount(0);
});
