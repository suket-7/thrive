import type { ReactNode } from "react";
import { LAUNCHED } from "@/lib/site";
import { breadcrumb } from "@/lib/seo";
import { JsonLd } from "./JsonLd";
import { Nav } from "./Nav";
import { Footer, Glass, Phone, Shot } from "./ui";

/** The frame of the Features, How it works, Science and FAQ pages. "name" is the page's name in the menu. */
export function Guide({ name, path, title, lead, className = "", children }: { name: string; path: string; title: string; lead: string; className?: string; children: ReactNode }) {
  return (
    <>
      <JsonLd data={[breadcrumb([name, path])]} />
      <Nav />
      <main className={`guide ${className}`} id="main">
        <header><h1>{title}</h1><p className="lead">{lead}</p></header>
        {children}
        <aside className="guide-end">
          <h2>{LAUNCHED ? "Start with your next workout." : "Be first to try Thrive."}</h2>
          <p className="lead">{LAUNCHED ? "Get the app for your phone." : "Coming soon to Android and iPhone."}</p>
          <Glass href={LAUNCHED ? "/download" : "/waitlist"} track={`${name.toLowerCase().replaceAll(" ", "-")}-join`}>{LAUNCHED ? "Get Thrive" : "Join the waitlist"}</Glass>
        </aside>
      </main>
      <Footer />
    </>
  );
}

export function Row({ id, tag, title, shot, alt, main, children }: { id: string; tag: string; title: string; shot: string; alt: string; main?: boolean; children: ReactNode }) {
  return (
    <section className="guide-row" id={id}>
      <div className="guide-text"><h2><small>{tag}</small>{title}</h2>{children}</div>
      <Phone><Shot name={shot} alt={alt} eager={main} /></Phone>
    </section>
  );
}
