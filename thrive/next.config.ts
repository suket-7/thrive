import type { NextConfig } from "next";
import { LEGAL, SITE_URL, SUPABASE_URL } from "./lib/site";

const config: NextConfig = {
  images: {
    remotePatterns: [new URL(`${SUPABASE_URL}/storage/v1/object/public/blog/**`)],
    // Some home and phone networks translate internet addresses into a form that Next.js takes for private ones. Not needed on Vercel.
    dangerouslyAllowLocalIP: !process.env.VERCEL,
  },
  turbopack: { root: __dirname },
  // The server publishes the legal pages, so there is only one version of each.
  redirects: async () => [
    // The site's other addresses. Links to them keep working, and search engines see only one copy of the site.
    ...["liftiq-iota.vercel.app", "movewiththrive.vercel.app"].map((value) => ({ source: "/:path*", has: [{ type: "host" as const, value }], destination: `${SITE_URL}/:path*`, permanent: true })),
    { source: "/privacy", destination: LEGAL.privacy, permanent: false },
    { source: "/terms", destination: LEGAL.terms, permanent: false },
  ],
};
export default config;
