import type { MetadataRoute } from "next";
import { getPosts, imageUrl } from "@/lib/blog";
import { LAUNCHED, SITE_URL } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = ["/", "/features", "/how-it-works", "/science", "/faq", "/blog", LAUNCHED ? "/download" : "/waitlist", "/manifesto", "/editorial", "/privacy-choices"].map((path) => ({ url: new URL(path, SITE_URL).href }));
  const posts = (await getPosts()).map((p) => ({ url: `${SITE_URL}/blog/${p.slug}`, lastModified: p.updated_at, images: [imageUrl(p.image)] }));
  return [...pages, ...posts];
}
