import { expect, test } from "@playwright/test";

const API = "**/api/waitlist";

test("waitlist: joins with an email and the link's source", async ({ page }) => {
  let sent: Record<string, unknown> = {};
  await page.route(API, async (route) => { sent = route.request().postDataJSON(); await route.fulfill({ json: { ok: true } }); });
  await page.goto("/waitlist?from=instagram");
  await page.getByLabel("Your email").fill("  sam@example.com ");
  await page.getByLabel("Your email").press("Enter");
  await expect(page.getByRole("heading", { name: "You're on the list." })).toBeVisible();
  expect(sent).toEqual({ email: "sam@example.com", company: "", from: "instagram" });
});

test("waitlist: a wrong email is caught before sending", async ({ page }) => {
  let calls = 0;
  await page.route(API, async (route) => { calls++; await route.fulfill({ json: { ok: true } }); });
  await page.goto("/waitlist");
  await page.getByLabel("Your email").fill("sam@example");
  await page.getByRole("button", { name: "Join waitlist" }).click();
  await expect(page.locator(".wait-error")).toHaveText("Please check your email address.");
  await expect(page.getByLabel("Your email")).toBeFocused();
  expect(calls).toBe(0);
});

test("waitlist: a server problem keeps the email so you can try again", async ({ page }) => {
  let ok = false;
  await page.route(API, (route) => ok ? route.fulfill({ json: { ok: true } }) : route.fulfill({ status: 500, json: { error: "x" } }));
  await page.goto("/waitlist");
  await page.getByLabel("Your email").fill("sam@example.com");
  await page.getByRole("button", { name: "Join waitlist" }).click();
  await expect(page.locator(".wait-error")).toContainText("try again");
  await expect(page.getByLabel("Your email")).toHaveValue("sam@example.com");
  ok = true;
  await page.getByRole("button", { name: "Join waitlist" }).click();
  await expect(page.locator(".wait-done")).toBeVisible();
});
