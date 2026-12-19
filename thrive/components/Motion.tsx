"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { gsap, prefersReduced, ScrollTrigger } from "@/lib/gsap";
import { art, type ArtName } from "./icons";

/** Brings a section's letters and copy into focus the first time it scrolls into view. */
export function Reveal({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (prefersReduced()) return;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ scrollTrigger: { trigger: ref.current, start: "top 82%", once: true } });
      tl.from(".char", { autoAlpha: 0, y: 12, filter: "blur(8px)", duration: 0.6, stagger: 0.018, ease: "power2.out" })
        .from("[data-after]", { autoAlpha: 0, y: 14, filter: "blur(6px)", duration: 0.7, stagger: 0.12, ease: "power2.out" }, "-=0.35");
    }, ref);
    return () => ctx.revert();
  }, []);
  return <div ref={ref} className={className}>{children}</div>;
}

/** Text, where the two objects open up inside it, and the objects. */
const PHRASES: [string, number, ArtName, ArtName][] = [
  ["next workout", 7, "dumbbell", "shoe"],
  ["daily calories", 8, "bowl", "scales"],
  ["protein goal", 4, "bowl", "chart"],
  ["next set", 6, "dumbbell", "spark"],
  ["recovery day", 5, "heart", "moon"],
  ["training plan", 5, "chart", "dumbbell"],
];

/** The closing line. Each phrase arrives letter by letter, opens for two objects, closes, then makes way. About 4.5 s each. */
export function Rotor() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (prefersReduced()) return;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ repeat: -1, paused: true });
      const rows = gsap.utils.toArray<HTMLElement>(".rotor-row");
      gsap.set(rows.slice(1), { autoAlpha: 0 });
      rows.forEach((row, i) => {
        const chars = row.querySelectorAll(".rc"), slot = row.querySelectorAll(".slot"), at = i * 4.5;
        tl.set(row, { autoAlpha: 1 }, at)
          .fromTo(chars, { opacity: 0, y: 16, filter: "blur(8px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.45, stagger: 0.025, ease: "power2.out", immediateRender: i > 0 }, at)
          .fromTo(slot, { width: 0, scale: 0.2, rotate: -25, opacity: 0 }, { width: "1em", scale: 1, rotate: 0, opacity: 1, duration: 0.5, stagger: 0.07, ease: "back.out(1.8)" }, at + 1.7)
          .to(slot, { width: 0, scale: 0.2, rotate: 20, opacity: 0, duration: 0.35, stagger: 0.07, ease: "power2.in" }, at + 3)
          .to(chars, { opacity: 0, y: -14, filter: "blur(8px)", duration: 0.3, stagger: 0.012, ease: "power2.in" }, at + 3.95)
          .set(row, { autoAlpha: 0 }, at + 4.48);
      });
      ScrollTrigger.create({ trigger: ref.current, start: "top bottom", end: "bottom top", onToggle: (s) => tl.paused(!s.isActive) });
    }, ref);
    return () => ctx.revert();
  }, []);
  return (
    <span className="rotor" ref={ref} aria-hidden="true">
      {PHRASES.map(([text, cut, a, b], i) => (
        <span key={text} className="rotor-row" data-first={i === 0 || undefined}>
          {[...text].map((c, n) => (
            <span key={n}>{n === cut && <><span className="slot">{art[a]}</span><span className="slot">{art[b]}</span></>}<span className="rc">{c === " " ? "\u00a0" : c}</span></span>
          ))}
        </span>
      ))}
    </span>
  );
}
