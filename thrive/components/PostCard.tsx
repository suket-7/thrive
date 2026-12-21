import Image from "next/image";
import { getPosts, imageUrl, type PostCard as Card } from "@/lib/blog";
import { Reveal } from "./Motion";
import { SiteLink } from "./SiteLink";
import { Chars, Glass } from "./ui";

export function PostCard({ post, level: H = "h3", big }: { post: Card; level?: "h2" | "h3"; big?: boolean }) {
  return (
    <article className={big ? "post-card big" : "post-card"}>
      <Image src={imageUrl(post.image)} alt={post.image_alt} width={1600} height={900} sizes={big ? "(max-width: 900px) 92vw, 640px" : "(max-width: 640px) 92vw, (max-width: 1000px) 45vw, 380px"} preload={big} fetchPriority={big ? "high" : undefined} />
      <div>
        <p className="post-tag"><b>{post.category}</b>{post.format}</p>
        <H><SiteLink href={`/blog/${post.slug}`}>{post.title}</SiteLink></H>
        <p>{post.description}</p>
      </div>
    </article>
  );
}

const HOME = ["how-to-lose-belly-fat", "beginner-strength-training-plan", "how-much-protein-per-day"];

/** Three articles on the home page. */
export async function LatestPosts() {
  const posts = (await getPosts()).filter((p) => HOME.includes(p.slug));
  return (
    <section className="latest">
      <Reveal>
        <h2><Chars lines={["Train smarter, starting today."]} /></h2>
        <p className="lead" data-after>Clear guides on lifting, eating, and recovering, with the sources to back them up.</p>
        <div className="post-grid" data-after>{posts.map((p) => <PostCard key={p.slug} post={p} />)}</div>
        <div className="actions" data-after><Glass href="/blog" track="read-blog">Read the blog</Glass></div>
      </Reveal>
    </section>
  );
}
