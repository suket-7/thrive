/** Published articles for movewiththrive.com/blog. Without ?slug= it lists them, newest first; with it, one complete article. */
const BASE = Deno.env.get("SUPABASE_URL")!;
const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const CARD = "slug,title,description,category,format,image,image_alt,published_at,updated_at";

Deno.serve(async (req) => {
  if (req.method !== "GET") return Response.json({ error: "Use GET." }, { status: 405 });
  const slug = new URL(req.url).searchParams.get("slug");
  if (slug !== null && !/^[a-z0-9-]{1,100}$/.test(slug)) return Response.json({ error: "Not found." }, { status: 404 });

  const query = slug ? `select=*&slug=eq.${slug}` : `select=${CARD}&order=published_at.desc,slug`;
  const res = await fetch(`${BASE}/rest/v1/posts?published=is.true&published_at=lte.now&${query}`, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } });
  if (!res.ok) {
    console.error("posts failed", res.status, await res.text());
    return Response.json({ error: "That didn't work. Please try again." }, { status: 500 });
  }
  const posts = await res.json();
  if (!slug) return Response.json(posts);
  return posts[0] ? Response.json(posts[0]) : Response.json({ error: "Not found." }, { status: 404 });
});
