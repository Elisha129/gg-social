import { expect, test } from "@playwright/test";

/** Smoke tests: every public page renders for a logged-out visitor. */

test("landing page shows the hero and sign-up links", async ({ page }) => {
  const res = await page.goto("/");
  expect(res?.status()).toBe(200);
  await expect(page).toHaveTitle(/GG/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Every game.");
  await expect(page.getByRole("link", { name: "Create your player card" }).first()).toHaveAttribute("href", "/signup");
});

test("landing footer links to the legal and help pages", async ({ page }) => {
  await page.goto("/");
  // The footer sits inside <main>, so it has no contentinfo role: find it by its nav label.
  const footer = page.getByRole("navigation", { name: "Legal and help" });
  for (const href of ["/privacy", "/terms", "/guidelines", "/help"]) {
    await expect(footer.locator(`a[href="${href}"]`)).toBeVisible();
  }
});

test("login page shows the form", async ({ page }) => {
  const res = await page.goto("/login");
  expect(res?.status()).toBe(200);
  await expect(page).toHaveTitle(/Log in/);
  await expect(page.locator('input[name="email"]')).toBeVisible();
  await expect(page.locator('input[name="password"]')).toBeVisible();
});

test("signup page shows the form", async ({ page }) => {
  const res = await page.goto("/signup");
  expect(res?.status()).toBe(200);
  await expect(page).toHaveTitle(/Sign up/);
  // UX uplift P1: email, password, birth month/year (13+) and one Terms + Guidelines checkbox.
  // The G TOKEN and display name moved to /setup.
  for (const name of ["email", "password", "accept"]) {
    await expect(page.locator(`input[name="${name}"]`)).toBeVisible();
  }
  for (const name of ["birth_month", "birth_year"]) {
    await expect(page.locator(`select[name="${name}"]`)).toBeVisible();
  }
});

test("login offers a password reset", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("link", { name: "Forgot password?" }).click();
  await expect(page).toHaveURL(/\/login\/forgot/);
  await expect(page.locator('input[name="email"]')).toBeVisible();
});

test("unknown page returns the 404 screen", async ({ page }) => {
  // Logged out, the proxy sends unknown paths to /login first; the 404 is checked through a public prefix.
  const res = await page.goto("/auth/this-page-does-not-exist");
  expect(res?.status()).toBe(404);
  await expect(page.getByText("Nothing in this lobby.")).toBeVisible();
});

const LEGAL = [
  { path: "/privacy", heading: /Privacy/i, title: /Privacy/ },
  { path: "/terms", heading: /Terms/i, title: /Terms/ },
  { path: "/help", heading: /Help/i, title: /Help/ },
];

for (const p of LEGAL) {
  test(`${p.path} renders for logged-out visitors`, async ({ page }) => {
    const res = await page.goto(p.path);
    expect(res?.status()).toBe(200);
    expect(page.url()).not.toContain("/login");
    await expect(page).toHaveTitle(p.title);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(p.heading);
  });
}

test("privacy policy covers Steam data, age and deletion", async ({ page }) => {
  await page.goto("/privacy");
  const main = page.locator("article");
  await expect(main).toContainText("Steam");
  await expect(main).toContainText("13");
  await expect(main).toContainText(/delete/i);
  await expect(page.getByRole("note")).toContainText(/draft pending legal review/i);
});

test("help center covers the core rules", async ({ page }) => {
  await page.goto("/help");
  const main = page.locator("article");
  await expect(main).toContainText("G TOKEN");
  await expect(main).toContainText("60 seconds");
  await expect(main).toContainText("24 hours");
  await expect(main).toContainText("25 gg");
});

// /guidelines is built by workstream W3 in parallel. On the W5 branch alone this test fails
// (the page does not exist yet); it must pass once W3 and W5 are merged. Not skipped on purpose.
test("/guidelines renders for logged-out visitors (needs W3)", async ({ page }) => {
  const res = await page.goto("/guidelines");
  expect(page.url()).not.toContain("/login");
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});
