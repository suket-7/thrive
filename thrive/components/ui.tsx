import Image from "next/image";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { Mark } from "./icons";

export function Glass({ href, children, className = "" }: { href: string; children: ReactNode; className?: string }) {
  return (
    <Link href={href} className={`glass ${className}`}>
      <span className="glass-label">{children}</span>
      <span className="glass-shine" />
      <span className="glass-ring" />
    </Link>
  );
}

export function Nav({ cta = "Get Thrive", href = "/download" }: { cta?: string; href?: string }) {
  return (
    <header className="nav">
      <Link href="/#top" className="logo" aria-label="Thrive home"><Mark />thrive</Link>
      <Glass href={href} className="glass-nav">{cta}</Glass>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="foot">
      <nav aria-label="Legal">
        <a href="/terms">Terms of use</a><i>•</i>
        <Link href="/privacy-choices">Your privacy choices</Link><i>•</i>
        <a href="/privacy">Privacy policy</a><i>•</i>
        <Link href="/manifesto">Why Thrive</Link>
      </nav>
      <span>© 2026 Thrive</span>
    </footer>
  );
}

/** Splits text so it can arrive letter by letter. Screen readers get the plain sentence. */
export function Chars({ lines }: { lines: string[] }) {
  let i = 0;
  return (
    <>
      <span className="sr-only">{lines.join(" ")}</span>
      <span aria-hidden="true">
        {lines.map((line) => (
          <span key={line} className="line">
            {line.split(" ").map((word, w) => (
              <span key={w}>{w > 0 && " "}<span className="word">{[...word].map((c, n) => <span key={n} className="char" style={{ "--i": i++ } as CSSProperties}>{c}</span>)}</span></span>
            ))}{" "}
          </span>
        ))}
      </span>
    </>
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

export function Shot({ name, alt, eager }: { name: string; alt: string; eager?: boolean }) {
  return <Image draggable={false} className="shot" src={`/screenshots/${name}.png`} alt={alt} width={780} height={1688} sizes="378px" preload={eager} />;
}
