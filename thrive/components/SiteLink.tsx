"use client";
import Link from "next/link";
import type { ComponentProps, MouseEvent } from "react";

/**
 * A link within the site. On the home page, links to its sections ("/#waitlist") scroll there directly:
 * Next's own link doesn't scroll when the address has something after "?", as in links from Instagram and Facebook.
 */
export function SiteLink({ href, onClick, ...rest }: ComponentProps<typeof Link> & { href: string }) {
  function go(e: MouseEvent<HTMLAnchorElement>) {
    onClick?.(e);
    if (!href.startsWith("/#") || location.pathname !== "/" || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const section = document.getElementById(href.slice(2));
    if (!section) return;
    e.preventDefault();
    location.hash = href.slice(1);
    section.scrollIntoView(); // also when the address already ends in this section
  }
  return <Link href={href} onClick={go} {...rest} />;
}
