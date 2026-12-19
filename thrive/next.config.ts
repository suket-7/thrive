import type { NextConfig } from "next";
import { LEGAL, SITE_URL } from "./lib/site";

const config: NextConfig = {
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
