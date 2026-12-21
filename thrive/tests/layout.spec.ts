import { expect, test } from "@playwright/test";

/** Positions measured on the design reference, adjusted for how many lines our copy takes: [x, y, width, height]. null = not comparable (different copy). */
const REFERENCE: Record<string, { size: [number, number]; boxes: Record<string, (number | null)[]> }> = {
  desktop: { size: [1363, 936], boxes: {
    ".glass-nav": [1183, 34, 148, 56], h1: [null, 133, null, 135], ".hero .lead": [403, 293, 557, 110], ".hero .glass": [null, 447, null, 69],
    ".deck-card": [493, 595, 378, 777], ".cases": [0, 1469, 1363, 1352], ".cases h2": [null, 1524, null, 114], ".rail-pill": [null, 1807, null, 88],
    ".controls": [883, 2538, 44, 98], ".continuity": [0, 2821, 1363, 1038], ".continuity h2": [null, 2921, null, 48], ".closing": [null, null, null, 858], ".foot": [0, null, 1363, 85],
  } },
  mobile: { size: [390, 844], boxes: {
    ".glass-nav": [270, 29, 96, 40], h1: [null, 158, null, 72], ".hero .glass": [null, null, null, 56], ".deck-card": [75, null, 240, 494],
    ".cases h2": [null, null, null, 67], ".rail-pill": [null, null, null, 56],
  } },
};

for (const [name, { size, boxes }] of Object.entries(REFERENCE)) {
  test(`${name} layout is within 24px of the reference`, async ({ page }) => {
    await page.setViewportSize({ width: size[0], height: size[1] });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    // The reference shows one phone, so measure a one-phone demo.
    await page.evaluate(() => [...document.querySelectorAll<HTMLElement>(".case[aria-pressed]")].find((e) => e.textContent === "Workouts")!.click());
    await expect(page.locator(".demo-phone")).toBeVisible();
    for (const [selector, want] of Object.entries(boxes)) {
      const box = (await page.locator(selector).first().boundingBox())!;
      const got = [box.x, box.y, box.width, box.height];
      const off = want.map((v, i) => (v === null ? 0 : Math.round(got[i] - v)));
      console.log(`${name} ${selector}: off by ${off.join(", ")}`);
      expect.soft(Math.max(...off.map(Math.abs)), `${selector} off by ${off}`).toBeLessThanOrEqual(24);
    }
  });
}

for (const [width, height] of [[1920, 1080], [1440, 900], [1363, 936], [1280, 800], [768, 1024], [430, 932], [390, 844], [375, 812]]) {
  test(`no sideways scroll or errors at ${width}x${height}`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    await page.setViewportSize({ width, height });
    for (const path of ["/", "/features", "/how-it-works", "/science", "/faq", "/download", "/waitlist", "/manifesto", "/privacy-choices", "/editorial", "/blog", "/blog/exercise-and-blood-pressure"]) {
      await page.goto(path);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
    }
    expect(errors).toEqual([]);
  });
}

for (const width of [1440, 390, 320]) {
  test(`logo: the word is level with the ring and clear of the menu at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    for (const selector of [".logo", ".foot-brand"]) {
      const off = await page.locator(selector).evaluate((e) => {
        const ring = e.querySelector("svg")!.getBoundingClientRect(), word = e.querySelector("span")!, box = word.getBoundingClientRect(), css = getComputedStyle(word);
        const c = document.createElement("canvas").getContext("2d")!;
        c.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
        const t = c.measureText("T");
        const baseline = box.y + (box.height - t.fontBoundingBoxAscent - t.fontBoundingBoxDescent) / 2 + t.fontBoundingBoxAscent;
        return Math.abs(baseline - t.actualBoundingBoxAscent / 2 - ring.y - ring.height / 2);
      });
      expect(off, selector).toBeLessThanOrEqual(1);
    }
    const logo = (await page.locator(".logo").boundingBox())!, toggle = await page.locator(".nav-toggle").boundingBox();
    if (toggle) expect(logo.x + logo.width).toBeLessThanOrEqual(toggle.x);
  });
}
