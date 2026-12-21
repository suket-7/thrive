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

test("before launch, no button promises a download", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: /Get it on/ })).toHaveCount(0);
  await expect(page.locator(".hero .soon")).toHaveText("Coming soon to Android and iPhone");
  await page.locator(".glass-nav").click();
  await expect(page).toHaveURL(/\/waitlist$/);
  await page.goto("/download");
  await expect(page.locator(".get-status")).toBeVisible();
  await page.getByRole("link", { name: "Thrive home" }).click();
  await expect(page.locator(".hero")).toBeVisible();
});

test("header links lead to pages of their own, also from other pages", async ({ page }) => {
  for (const [label, path] of [["Features", "features"], ["How it works", "how-it-works"], ["Science", "science"], ["FAQ", "faq"], ["Blog", "blog"], ["Why Thrive", "manifesto"]]) {
    await page.goto("/waitlist");
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: label }).click();
    await expect(page).toHaveURL(new RegExp(`/${path}$`));
    await expect(page.locator("h1")).toBeInViewport();
    // The heading must be clear of the fixed header.
    expect((await page.locator("h1").boundingBox())!.y, label).toBeGreaterThan(104);
  }
});

test("home page sections lead to the pages with the full story", async ({ page }) => {
  await page.goto("/");
  expect(await page.locator(".more a").evaluateAll((all) => all.map((e) => e.getAttribute("href")))).toEqual(["/how-it-works", "/features", "/science", "/faq"]);
  await page.locator(".more a").last().click();
  await expect(page).toHaveURL(/\/faq$/);
  await page.getByText("What is the recovery score?").click();
  await expect(page.getByText("A number from 0 to 100")).toBeVisible();
});

test("phone menu opens, closes with Escape, and navigates", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  const menu = page.locator("#menu");
  await expect(menu).toBeHidden();
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(menu).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(page.getByRole("button", { name: "Open menu" })).toBeFocused();
  await page.getByRole("button", { name: "Open menu" }).click();
  await menu.getByRole("link", { name: "FAQ" }).click();
  await expect(page).toHaveURL(/\/faq$/);
  await expect(menu).toBeHidden();
  await expect(page.locator("h1")).toBeInViewport();
});

test("questions open, and unknown pages offer a way back", async ({ page }) => {
  await page.goto("/");
  const first = page.locator(".faq details").first();
  await expect(first.locator("p")).toBeHidden();
  await first.locator("summary").click();
  await expect(first.locator("p")).toBeVisible();
  expect((await page.goto("/no-such-page"))!.status()).toBe(404);
  await page.getByRole("link", { name: "Back to home" }).click();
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

test("legal pages show the server's versions at this site's address", async ({ request }) => {
  test.setTimeout(120_000); // the server may need a minute to wake up
  for (const path of ["/privacy", "/terms"]) {
    const res = await request.get(path, { maxRedirects: 0 });
    expect(res.status()).toBe(200);
    expect(res.headers()["x-robots-tag"]).toBe("noindex");
    expect(await res.text()).toContain(path === "/privacy" ? "<h1>Privacy policy</h1>" : "<h1>Terms of use</h1>");
  }
});

test("reduced motion shows finished demos", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".duo .cta")).toBeVisible();
  await expect(page.locator(".review-total b").first()).toHaveText("460");
  await expect(page.locator(".pair-front .dial b")).toHaveText("1,407");
});

test("section links also scroll for visitors from Instagram or Facebook, every time", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/?fbclid=abc");
  const link = page.locator(".hero .glass");
  for (let i = 0; i < 2; i++) {
    await link.click();
    await expect(page.locator(".closing-line")).toBeInViewport();
    await page.getByRole("link", { name: "Thrive home" }).click();
    await expect(page.locator("h1")).toBeInViewport();
  }
});
