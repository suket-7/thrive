import { Marked } from "marked";
import { SUPABASE_KEY, SUPABASE_URL } from "./site";

export const CATEGORIES = ["Training", "Nutrition", "Health"] as const;

export interface PostCard {
  slug: string; title: string; description: string; category: (typeof CATEGORIES)[number]; format: string;
  image: string; image_alt: string; published_at: string; updated_at: string;
}
export interface Post extends PostCard { takeaways: string[]; body: string; sources: { title: string; url: string }[]; related: string[] }

/** Articles come from supabase/functions/blog. Pages refresh at most once an hour; if Supabase is down, visitors keep seeing the last good version. */
async function load<T>(query = ""): Promise<T | null> {
  const res = await fetch(`${SUPABASE_URL}/functions/v1/blog${query}`, { headers: { Authorization: `Bearer ${SUPABASE_KEY}` }, next: { revalidate: 3600 } });
  if (res.status === 404 && query) return null;
  if (!res.ok) throw new Error(`Blog: ${res.status}`);
  return res.json();
}
export const getPosts = async () => (await load<PostCard[]>())!;
export const getPost = (slug: string) => load<Post>(`?slug=${encodeURIComponent(slug)}`);

export const imageUrl = (image: string) => `${SUPABASE_URL}/storage/v1/object/public/blog/${image}`;
export const formatDate = (iso: string) => new Date(iso).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "America/New_York" });
export const readingTime = (body: string) => Math.max(1, Math.round(body.split(/\s+/).length / 220));

const toId = (text: string) => text.toLowerCase().replace(/&[^;]+;|[^a-z0-9 ]/g, "").trim().replace(/ +/g, "-");

/** Turns an article's Markdown into HTML, with an id on each section for the contents list. Articles are written by us, so the HTML is trusted. */
export function render(body: string) {
  const sections: { id: string; text: string }[] = [];
  const md = new Marked({
    renderer: {
      heading({ tokens, depth, text }) {
        const id = toId(text);
        if (depth === 2) sections.push({ id, text });
        return `<h${depth} id="${id}">${this.parser.parseInline(tokens)}</h${depth}>`;
      },
      checkbox: () => `<i class="box" aria-hidden="true"></i>`,
    },
    hooks: {
      // Wide tables scroll sideways on their own, not with the page.
      postprocess: (html) => html.replace(/<table>/g, `<div class="wide-table" tabindex="0" role="group" aria-label="Table"><table>`).replace(/<\/table>/g, "</table></div>").replace(/<th><\/th>/g, "<td></td>"),
    },
  });
  return { html: md.parse(body, { async: false }), sections };
}
