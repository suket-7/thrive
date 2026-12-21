import type { NextConfig } from "next";
import { LEGAL, SITE_URL, SUPABASE_URL } from "./lib/site";

const config: NextConfig = {
  images: {
    formats: ["image/avif", "image/webp"], // AVIF is the smaller of the two; older browsers get WebP or the original format
    deviceSizes: [640, 750, 828, 1080, 1200, 1600], // our largest pictures are 1600 wide
    remotePatterns: [new URL(`${SUPABASE_URL}/storage/v1/object/public/blog/**`)],
    // Some home and phone networks translate internet addresses into a form that Next.js takes for private ones. Not needed on Vercel.
    dangerouslyAllowLocalIP: !process.env.VERCEL,
  },
  turbopack: { root: __dirname },
  redirects: async () => [
    // The site's other addresses. Links to them keep working, and search engines see only one copy of the site.
    ...["liftiq-iota.vercel.app", "movewiththrive.vercel.app"].map((value) => ({ source: "/:path*", has: [{ type: "host" as const, value }], destination: `${SITE_URL}/:path*`, permanent: true })),
  ],
  // The app's server publishes the legal pages, so there is only one version of each. Visitors see them at this site's own address.
  rewrites: async () => [
    { source: "/privacy", destination: LEGAL.privacy },
    { source: "/terms", destination: LEGAL.terms },
  ],
  headers: async () => [
    // These two pages still call the app LiftIQ. Visitors can read them, but Google shouldn't list them under Thrive. Remove once the server's text says Thrive.
    { source: "/(privacy|terms)", headers: [{ key: "X-Robots-Tag", value: "noindex" }] },
    {
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Content-Security-Policy", value: "base-uri 'self'; form-action 'self'; frame-ancestors 'self'; object-src 'none'" },
      ],
    },
  ],
};
export default config;
