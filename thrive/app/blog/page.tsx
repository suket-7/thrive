import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { Nav } from "@/components/Nav";
import { PostCard } from "@/components/PostCard";
import { Footer } from "@/components/ui";
import { CATEGORIES, getPosts } from "@/lib/blog";
import { breadcrumb, pageMeta } from "@/lib/seo";

const meta = pageMeta("Fitness, Nutrition & Health Blog", "Practical guides on strength training, protein, weight loss, sleep, and heart health. Plain language, real numbers, and sources you can check.", "/blog");
export const metadata: Metadata = { ...meta, alternates: { ...meta.alternates, types: { "application/rss+xml": "/blog/rss.xml" } } };

export default async function Blog() {
  const [first, ...rest] = await getPosts();
  return (
    <>
      <JsonLd data={[breadcrumb(["Blog", "/blog"])]} />
      <Nav />
      <main className="blog" id="main">
        <header>
          <h1>The Thrive blog</h1>
          <p className="lead">Straight answers on training, eating, and feeling better, with the research to back them up.</p>
          <nav aria-label="Topics">{CATEGORIES.map((c) => <a key={c} href={`#${c.toLowerCase()}`}>{c}</a>)}</nav>
        </header>
        {first && <PostCard post={first} level="h2" big />}
        {CATEGORIES.map((c) => (
          <section key={c} id={c.toLowerCase()} aria-labelledby={`${c}-title`}>
            <h2 id={`${c}-title`}>{c}</h2>
            <div className="post-grid">{rest.filter((p) => p.category === c).map((p) => <PostCard key={p.slug} post={p} />)}</div>
          </section>
        ))}
      </main>
      <Footer />
    </>
  );
}
