import { LEGAL } from "./site";

/**
 * A legal page, as published by the app's server, so there is only one version of each. Refreshed at most once an hour.
 * These pages still call the app LiftIQ, so Google is asked not to list them under Thrive. Remove "noindex" once they say Thrive.
 */
export async function legalPage(name: keyof typeof LEGAL) {
  const res = await fetch(LEGAL[name], { next: { revalidate: 3600 } });
  if (!res.ok) return Response.redirect(LEGAL[name], 307);
  return new Response(await res.text(), { headers: { "Content-Type": "text/html; charset=utf-8", "X-Robots-Tag": "noindex" } });
}
