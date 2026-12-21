import type { Metadata } from "next";
import { SITE_URL } from "./site";

/** The same "@id" everywhere tells search engines that every page is by the same company. */
export const PUBLISHER = { "@id": `${SITE_URL}/#organization`, name: "Thrive", url: SITE_URL, logo: `${SITE_URL}/apple-icon` };

/** Google cuts titles off at about 60 characters, so " · Thrive" is only added when it fits, and never to a title that already says Thrive. */
export const pageTitle = (title: string) => ({ absolute: title.includes("Thrive") || title.length > 51 ? title : `${title} · Thrive` });

/** Search and share details of one page. Without it, a page would be shared with the home page's title and address. */
export const pageMeta = (title: string, description: string, path: string): Metadata => ({
  title: pageTitle(title), description,
  alternates: { canonical: path },
  openGraph: { title, description, url: path, siteName: "Thrive", type: "website", images: ["/opengraph-image"] },
});
