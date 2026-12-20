import type { Metadata } from "next";
import { SITE_URL } from "./site";

export const PUBLISHER = { name: "Thrive", url: SITE_URL };

/** Search and share details of one page. Without it, a page would be shared with the home page's title and address. */
export const pageMeta = (title: string, description: string, path: string): Metadata => ({
  title, description,
  alternates: { canonical: path },
  openGraph: { title, description, url: path, siteName: "Thrive", type: "website", images: ["/opengraph-image"] },
});
