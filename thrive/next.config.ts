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
    // The site's first address. Links to it keep working.
    { source: "/:path*", has: [{ type: "host", value: "liftiq-iota.vercel.app" }], destination: `${SITE_URL}/:path*`, permanent: false },
    { source: "/privacy", destination: LEGAL.privacy, permanent: false },
    { source: "/terms", destination: LEGAL.terms, permanent: false },
  ],
};
export default config;
