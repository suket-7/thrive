import { expect, test } from "@playwright/test";

const chosen = (page: import("@playwright/test").Page) => page.locator('.case[aria-pressed="true"]');

test("selector: click, replay, pause and autoplay", async ({ page }) => {
  await page.goto("/");
  await page.locator(".demo").scrollIntoViewIfNeeded();
  await expect(chosen(page)).toHaveText("Meal photo");
  await page.locator('.case[aria-pressed]', { hasText: "Nutrition" }).click();
  await expect(chosen(page)).toHaveText("Nutrition");
  await page.waitForTimeout(1000);
  const pill = (await page.locator(".rail-pill").boundingBox())!, item = (await chosen(page).boundingBox())!;
  expect(Math.abs(pill.x + pill.width / 2 - item.x - item.width / 2)).toBeLessThan(2);

  await page.getByRole("button", { name: "Pause the demos" }).click();
  await page.waitForTimeout(9000);
  await expect(chosen(page)).toHaveText("Nutrition");
  await page.getByRole("button", { name: "Play the demos" }).click();
  await expect(chosen(page)).toHaveText("Barcode scan", { timeout: 9000 });
  await page.getByRole("button", { name: "Replay this demo" }).click();
  await expect(chosen(page)).toHaveText("Barcode scan");
});

test("selector: buttons slide to the next choice instead of jumping", async ({ page }) => {
  await page.goto("/");
  await page.locator(".demo").scrollIntoViewIfNeeded();
  await page.waitForTimeout(800);
  const path = await page.evaluate(() => new Promise<number[]>((done) => {
    const next = [...document.querySelectorAll<HTMLElement>('.case[aria-pressed="false"]')].find((e) => e.textContent === "Nutrition")!;
    const start = performance.now(), seen = [next.getBoundingClientRect().x];
    next.click();
    const frame = () => { seen.push(next.getBoundingClientRect().x); if (performance.now() - start < 1200) requestAnimationFrame(frame); else done(seen); };
    requestAnimationFrame(frame);
  }));
  const total = Math.abs(path.at(-1)! - path[0]);
  expect(total).toBeGreaterThan(50);
  expect(new Set(path.map(Math.round)).size).toBeGreaterThan(8);
});

test("selector: arrow keys reach every option", async ({ page }) => {
  await page.goto("/");
  await chosen(page).focus();
  const seen: string[] = [];
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press("ArrowRight");
    await expect(chosen(page)).toBeFocused();
    seen.push(await chosen(page).innerText());
  }
  expect(new Set(seen).size).toBe(8);
});

test("phone deck: click, arrow keys and swipe", async ({ page }) => {
  await page.goto("/");
  const front = page.locator('.deck-card[aria-pressed="true"]');
  await expect(front).toHaveAccessibleName("Home screen");
  await page.waitForTimeout(2200);
  const deck = (await front.boundingBox())!;
  await page.mouse.click(deck.x - 40, deck.y + 120);
  await expect(front).toHaveAccessibleName("Train screen");
  await page.keyboard.press("ArrowRight");
  await expect(front).toHaveAccessibleName("Food screen");
  await page.waitForTimeout(900);
  const x = deck.x + deck.width / 2, y = deck.y + 80;
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x - 120, y, { steps: 5 }); await page.mouse.up();
  await expect(front).toHaveAccessibleName("Home screen");
});

test("every button leads to the download page, and the logo returns home", async ({ page }) => {
  await page.goto("/");
  for (const link of await page.locator("a.glass").all()) await expect(link).toHaveAttribute("href", "/download");
  await page.locator(".glass-nav").click();
  await expect(page.getByRole("heading", { name: "Get Thrive" })).toBeVisible();
  await page.getByRole("link", { name: "Thrive home" }).click();
  await expect(page.locator(".hero")).toBeVisible();
});

test("gallery, whole-day cards and stats appear", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".shots figure")).toHaveCount(6);
  await page.locator(".board").scrollIntoViewIfNeeded();
  await expect(page.locator(".w4 strong")).toHaveText("5,200");
  await page.locator(".stats").scrollIntoViewIfNeeded();
  await expect(page.locator(".stats li").first()).toHaveText("95exercises");
  for (const card of await page.locator(".facts article").all()) await expect(card).toBeVisible();
});

test("gallery on a phone starts at the first screen and swipes to the last", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const middle = async (i: number) => { const b = (await page.locator(".shots figure").nth(i).boundingBox())!; return b.x + b.width / 2; };
  expect(Math.abs((await middle(0)) - 195)).toBeLessThan(3);
  await page.locator(".shots").evaluate((e) => { e.scrollLeft = e.scrollWidth; });
  await expect.poll(async () => Math.abs((await middle(5)) - 195)).toBeLessThan(3);
});

test("closing line rotates", async ({ page }) => {
  await page.goto("/");
  await page.locator(".closing").scrollIntoViewIfNeeded();
  const second = page.locator(".rotor-row").nth(1);
  await expect(second).toBeHidden();
  await expect(second).toBeVisible({ timeout: 8000 });
});

test("legal pages forward to the server's versions", async ({ request }) => {
  for (const path of ["/privacy", "/terms"]) {
    const res = await request.get(path, { maxRedirects: 0 });
    expect(res.status()).toBe(307);
    expect(res.headers().location).toContain(path);
  }
});

test("reduced motion shows finished demos", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".duo .cta")).toBeVisible();
  await expect(page.locator(".review-total b").first()).toHaveText("460");
  await expect(page.locator(".pair-front .dial b")).toHaveText("1,407");
});
