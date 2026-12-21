import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/JsonLd";
import { Nav } from "@/components/Nav";
import { PostCard } from "@/components/PostCard";
import { SiteLink } from "@/components/SiteLink";
import { Footer } from "@/components/ui";
import { WaitlistForm } from "@/components/WaitlistForm";
import { formatDate, getPost, getPosts, imageUrl, readingTime, render } from "@/lib/blog";
import { PUBLISHER, pageTitle } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

type Props = { params: Promise<{ slug: string }> };

export const generateStaticParams = async () => (await getPosts()).map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await getPost((await params).slug);
  if (!post) return {};
  const { title, description } = post, path = `/blog/${post.slug}`;
  return {
    title: pageTitle(title), description,
    alternates: { canonical: path },
    openGraph: { title, description, url: path, siteName: "Thrive", type: "article", publishedTime: post.published_at, modifiedTime: post.updated_at, section: post.category, images: [{ url: imageUrl(post.image), width: 1600, height: 900, alt: post.image_alt }] },
  };
}

export default async function Article({ params }: Props) {
  const post = await getPost((await params).slug);
  if (!post) notFound();
  const { html, sections } = render(post.body);
  const related = (await getPosts()).filter((p) => post.related.includes(p.slug));
  const url = `${SITE_URL}/blog/${post.slug}`;
  const updated = formatDate(post.updated_at) !== formatDate(post.published_at);
  return (
    <>
      <JsonLd data={[
        { "@type": "BlogPosting", headline: post.title, description: post.description, image: [imageUrl(post.image)], datePublished: post.published_at, dateModified: post.updated_at, articleSection: post.category, inLanguage: "en-US", mainEntityOfPage: url, author: { "@type": "Organization", name: "Thrive", url: `${SITE_URL}/editorial` }, publisher: { "@type": "Organization", ...PUBLISHER }, citation: post.sources.map((s) => s.url) },
        { "@type": "BreadcrumbList", itemListElement: [["Home", SITE_URL], ["Blog", `${SITE_URL}/blog`], [post.title, url]].map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })) },
      ]} />
      <Nav />
      <main className="article" id="main">
        <header>
          <nav className="crumbs" aria-label="Breadcrumb"><SiteLink href="/blog">Blog</SiteLink><span aria-hidden="true">/</span><SiteLink href={`/blog#${post.category.toLowerCase()}`}>{post.category}</SiteLink></nav>
          <h1>{post.title}</h1>
          <p className="lead">{post.description}</p>
          <p className="byline">By <SiteLink href="/editorial">Thrive</SiteLink> · <time dateTime={post.published_at}>{formatDate(post.published_at)}</time>{updated && <> · Updated <time dateTime={post.updated_at}>{formatDate(post.updated_at)}</time></>} · {readingTime(post.body)} min read</p>
        </header>
        <figure>
          <Image src={imageUrl(post.image)} alt={post.image_alt} width={1600} height={900} sizes="(max-width: 1100px) 94vw, 1040px" preload fetchPriority="high" />
          <figcaption>AI-generated image</figcaption>
        </figure>
        <aside className="takeaways" aria-labelledby="takeaways"><h2 id="takeaways">The short version</h2><ul>{post.takeaways.map((t) => <li key={t}>{t}</li>)}</ul></aside>
        <details className="toc"><summary data-track="article-contents">In this article<i aria-hidden="true" /></summary><ol>{sections.map((s) => <li key={s.id}><a href={`#${s.id}`}>{s.text}</a></li>)}</ol></details>
        <div className="prose" dangerouslySetInnerHTML={{ __html: html }} />
        <section className="article-join" aria-labelledby="join">
          <h2 id="join">Put this into practice with Thrive</h2>
          <p>One AI coach for your workouts, food, sleep, and recovery. Join the waitlist to be first to try it.</p>
          <WaitlistForm />
        </section>
        <section className="sources" aria-labelledby="sources">
          <h2 id="sources">Sources</h2>
          <ol>{post.sources.map((s) => <li key={s.url}><a href={s.url}>{s.title}</a></li>)}</ol>
          <p>This article is general information, not medical advice. It was written with the help of AI and checked against the sources above. <SiteLink href="/editorial">How we write</SiteLink></p>
        </section>
        {related.length > 0 && <section className="related" aria-labelledby="related"><h2 id="related">Keep reading</h2><div className="post-grid">{related.map((p) => <PostCard key={p.slug} post={p} />)}</div></section>}
      </main>
      <Footer />
    </>
  );
}
