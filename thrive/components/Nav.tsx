"use client";
import { useEffect, useRef, useState } from "react";
import { LAUNCHED, NAV_LINKS } from "@/lib/site";
import { CloseIcon, Mark, MenuIcon } from "./icons";
import { SiteLink } from "./SiteLink";
import { Glass } from "./ui";

/** Fixed header. It gets a frosted background once the page scrolls; below 1024px the links move into a menu. */
export function Nav({ cta = LAUNCHED ? "Get Thrive" : "Join waitlist", href = LAUNCHED ? "/download" : "/waitlist" }: { cta?: string; href?: string }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const header = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const check = () => setScrolled(window.scrollY > 24);
    check();
    window.addEventListener("scroll", check, { passive: true });
    return () => window.removeEventListener("scroll", check);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); toggle.current?.focus(); } };
    const onOutside = (e: Event) => { if (!header.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onOutside);
    document.addEventListener("focusin", onOutside);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onOutside);
      document.removeEventListener("focusin", onOutside);
    };
  }, [open]);

  const links = NAV_LINKS.map(([label, to]) => <SiteLink key={to} href={to} onClick={() => setOpen(false)}>{label}</SiteLink>);
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="nav" ref={header} data-solid={scrolled || open || undefined}>
        <SiteLink href="/#top" className="brand logo" aria-label="Thrive home" onClick={() => setOpen(false)}><Mark /><span>Thrive</span></SiteLink>
        <nav className="nav-links" aria-label="Main">{links}</nav>
        <div className="nav-end">
          <button ref={toggle} className="nav-toggle" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>
            {open ? <CloseIcon /> : <MenuIcon />}
          </button>
          <Glass href={href} className="glass-nav" track="header-button">{cta}</Glass>
        </div>
        <nav id="menu" className="nav-menu" aria-label="Menu" hidden={!open}>{links}</nav>
      </header>
    </>
  );
}
