import { expect, test } from "@playwright/test";

const SITE = "https://movewiththrive.com";

test("blog: the list leads to an article with contents, sources and a waitlist form", async ({ page }) => {
  await page.goto("/blog");
  await expect(page.locator(".post-card").first()).toBeVisible();
  expect(await page.locator(".post-card").count()).toBeGreaterThanOrEqual(50);
  await page.getByRole("link", { name: "How Much Protein Do You Need per Day? A Chart in Pounds" }).click();
  await expect(page).toHaveURL(/\/blog\/how-much-protein-per-day$/);
  await expect(page.locator(".prose table").first()).toBeVisible();
  expect(await page.locator(".sources li").count()).toBeGreaterThan(1);
  await expect(page.getByLabel("Your email")).toBeVisible();
  await page.locator(".toc summary").click();
  await page.locator(".toc a").last().click();
  await expect(page.locator(".prose h2").last()).toBeInViewport();
});

test("blog: unknown articles are not found", async ({ request }) => {
  expect((await request.get("/blog/no-such-article")).status()).toBe(404);
});

test("search: every page in the sitemap has its own title, description, address and one main heading", async ({ request, page }) => {
  const urls = [...(await (await request.get("/sitemap.xml")).text()).matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
  expect(urls.length).toBeGreaterThanOrEqual(60);
  const seen = new Set<string>(), links = new Set<string>(), ids = new Map<string, string[]>();
  for (const url of urls) {
    const res = await request.get(url.replace(SITE, "") || "/");
    expect(res.status(), url).toBe(200);
    await page.setContent(await res.text(), { waitUntil: "commit" });
    const p = await page.evaluate(() => {
      const meta = (s: string) => document.querySelector(s)?.getAttribute("content") ?? "";
      return {
        title: document.title, description: meta("meta[name=description]"), canonical: document.querySelector<HTMLLinkElement>("link[rel=canonical]")?.href,
        ogUrl: meta("meta[property='og:url']"), ogImage: meta("meta[property='og:image']"), h1: document.querySelectorAll("h1").length,
        noAlt: document.querySelectorAll("img:not([alt])").length, data: [...document.querySelectorAll("script[type='application/ld+json']")].map((s) => s.textContent!),
        links: [...document.querySelectorAll("a[href^='/']")].map((a) => a.getAttribute("href")!), ids: [...document.querySelectorAll("[id]:not(svg *)")].map((e) => e.id),
      };
    });
    const address = url.replace(/\/$/, "");
    expect(p.canonical?.replace(/\/$/, ""), url).toBe(address);
    expect(p.ogUrl.replace(/\/$/, ""), url).toBe(address);
    expect(p.ogImage, url).toMatch(/^https:/);
    expect(p.description.length, `${url}: ${p.description}`).toBeGreaterThan(50);
    expect(p.description.length, `${url}: ${p.description}`).toBeLessThanOrEqual(165);
    expect([p.h1, p.noAlt], url).toEqual([1, 0]);
    expect(new Set(p.ids).size, `${url} has the same id twice`).toBe(p.ids.length);
    for (const d of p.data) JSON.parse(d);
    for (const text of [p.title, p.description]) { expect(seen.has(text), `used twice: ${text}`).toBe(false); seen.add(text); }
    p.links.forEach((l) => links.add(l));
    ids.set(new URL(url).pathname, p.ids);
  }
  for (const link of links) {
    const [path, hash] = link.split("#");
    if (ids.has(path)) { if (hash) expect(ids.get(path), link).toContain(hash); }
    else if (!["/terms", "/privacy"].includes(path)) expect((await request.get(path)).status(), link).toBe(200);
  }
});

test("search: Google can read the icon, the site name and the main pages", async ({ request, page }) => {
  await page.goto("/");
  const icons = await page.locator("link[rel=icon]").evaluateAll((all) => all.map((e) => e.getAttribute("href")!));
  // Fixed addresses, without the "?..." that changes with every new version.
  expect(icons).toEqual(["/favicon.ico", "/icon-96.png", "/icon-192.png", "/icon.svg"]);
  for (const path of [...icons, "/apple-icon", "/logo.png"]) {
    const res = await request.get(path);
    expect(res.status(), path).toBe(200);
    expect(res.headers()["content-type"], path).toMatch(/^image\//);
  }
  const data = (await page.locator("script[type='application/ld+json']").allTextContents()).flatMap((t) => JSON.parse(t)["@graph"]);
  expect(data.find((d) => d["@type"] === "WebSite")).toMatchObject({ name: "Thrive", url: `${SITE}/` });
  const menu = await page.locator(".nav-links a").evaluateAll((all) => all.map((e) => e.getAttribute("href")!));
  expect(menu).toEqual(["/features", "/how-it-works", "/science", "/faq", "/blog", "/manifesto"]);
});
