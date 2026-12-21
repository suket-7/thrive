import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { LAUNCHED } from "@/lib/site";
import { Mark } from "./icons";
import { SiteLink } from "./SiteLink";

export function Glass({ href, children, className = "", track }: { href: string; children: ReactNode; className?: string; track?: string }) {
  return (
    <SiteLink href={href} className={`glass ${className}`} data-track={track}>
      <span className="glass-label">{children}</span>
      <span className="glass-shine" />
      <span className="glass-ring" />
    </SiteLink>
  );
}

/** A quiet link from a section of the home page to the page with the full story. */
export const More = ({ href, children }: { href: string; children: ReactNode }) => <p className="more"><SiteLink href={href}>{children}</SiteLink></p>;

export function Footer() {
  return (
    <footer className="foot">
      <SiteLink href="/#top" className="brand foot-brand"><Mark /><span>Thrive</span></SiteLink>
      <nav aria-label="Legal">
        <a href="/terms">Terms of use</a><i>•</i>
        <SiteLink href="/privacy-choices">Your privacy choices</SiteLink><i>•</i>
        <a href="/privacy">Privacy policy</a><i>•</i>
        <SiteLink href="/blog">Blog</SiteLink><i>•</i>
        <SiteLink href="/manifesto">Why Thrive</SiteLink><i>•</i>
        {LAUNCHED ? <SiteLink href="/download">Get Thrive</SiteLink> : <SiteLink href="/waitlist">Join the waitlist</SiteLink>}
      </nav>
      <span>© 2026 Thrive</span>
    </footer>
  );
}

/** A heading split so it can arrive letter by letter. Screen readers get the plain sentence. The text is in the page once, so search engines don't read it twice. */
export function Chars({ as: H, lines }: { as: "h1" | "h2"; lines: string[] }) {
  let i = 0;
  return (
    <H aria-label={lines.join(" ")}>
      <span aria-hidden="true">
        {lines.map((line) => (
          <span key={line} className="line">
            {line.split(" ").map((word, w) => (
              <span key={w}>{w > 0 && " "}<span className="word">{[...word].map((c, n) => <span key={n} className="char" style={{ "--i": i++ } as CSSProperties}>{c}</span>)}</span></span>
            ))}{" "}
          </span>
        ))}
      </span>
    </H>
  );
}

export function Phone({ children, className = "", style }: { children?: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <div className={`phone ${className}`} style={style}>
      <div className="phone-screen">{children}</div>
      <div className="island"><i /></div>
      <div className="phone-edge" />
    </div>
  );
}

/** "main" is the picture visitors see first: it is loaded before everything else. "eager" ones follow; the rest wait until they are scrolled to. */
export function Shot({ name, alt, main, eager }: { name: string; alt: string; main?: boolean; eager?: boolean }) {
  return <Image draggable={false} className="shot" src={`/screenshots/light/${name}.png`} alt={alt} width={780} height={1688} sizes="(max-width: 640px) 240px, 378px" {...(main ? { preload: true, fetchPriority: "high" } : eager && { loading: "eager" })} />;
}
