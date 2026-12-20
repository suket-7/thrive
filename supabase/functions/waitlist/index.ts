/** Saves sign-ups from movewiththrive.com. Public, so it is rate limited and never says whether an email was already there. */
const BASE = Deno.env.get("SUPABASE_URL")!;
const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, content-type",
};
const reply = (status: number, body: unknown) => Response.json(body, { status, headers: cors });

/** The visitor's IP address, scrambled with the project's secret key so it can't be turned back. */
async function visitorId(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(KEY + ip));
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return reply(405, { error: "Use POST." });

  const body = await req.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return reply(400, { error: "Please check your email address." });
  // Hidden on the page. Only bots fill it in, and they needn't know it was noticed.
  if (body.company) return reply(200, { ok: true });
  const source = typeof body.from === "string" && /^[a-z0-9_-]{1,40}$/i.test(body.from) ? body.from.toLowerCase() : null;

  const res = await fetch(`${BASE}/rest/v1/rpc/join_waitlist`, {
    method: "POST",
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ p_email: email, p_source: source, p_visitor: await visitorId(req) }),
  });
  if (!res.ok) {
    console.error("join_waitlist failed", res.status, await res.text());
    return reply(500, { error: "That didn't work. Please try again." });
  }
  return (await res.json()) ? reply(200, { ok: true }) : reply(429, { error: "Too many attempts. Please try again in an hour." });
});
