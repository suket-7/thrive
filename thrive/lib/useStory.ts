import { useEffect, useRef, type RefObject } from "react";
import { gsap, prefersReduced, ScrollTrigger } from "./gsap";

/**
 * Plays the scene inside `root`. Elements say when they appear and how:
 *   data-at="1.2"            seconds from the start of the scene
 *   data-fx="pop"            default; also "count" (number runs up from data-from), "fill" (bar grows
 *                            from data-from), "draw" (SVG stroke), "tick" (gets the class "on")
 * It only runs while on screen. With reduced motion the finished scene is shown instead.
 */
export function useStory(root: RefObject<HTMLElement | null>, opts: { run: string | number; paused?: boolean; hold?: number; loop?: boolean; onDone?: () => void }) {
  const { run, paused = false, hold = 2.6, loop = false } = opts;
  const tl = useRef<gsap.core.Timeline | null>(null);
  const state = useRef({ paused, visible: false, onDone: opts.onDone });

  useEffect(() => {
    state.current.paused = paused;
    state.current.onDone = opts.onDone;
    tl.current?.paused(paused || !state.current.visible);
  });

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const ctx = gsap.context(() => {
      const t = gsap.timeline({ paused: true, repeat: loop ? -1 : 0, onComplete: () => state.current.onDone?.() });
      for (const e of el.querySelectorAll<HTMLElement>("[data-at]")) {
        const at = Number(e.dataset.at);
        const from = Number(e.dataset.from ?? 0);
        switch (e.dataset.fx) {
          case "count": {
            const to = Number(e.dataset.to);
            const n = { v: from };
            const write = () => { e.textContent = Math.round(n.v).toLocaleString("en-US"); };
            t.fromTo(n, { v: from }, { v: to, duration: 1.1, ease: "power2.out", onUpdate: write, onStart: write }, at);
            e.textContent = from.toLocaleString("en-US");
            break;
          }
          case "fill": t.fromTo(e, { scaleX: from }, { scaleX: Number(e.dataset.to), duration: 1.1, ease: "power2.out" }, at); break;
          case "draw": t.fromTo(e, { strokeDashoffset: 100 * (1 - from) }, { strokeDashoffset: 100 * (1 - Number(e.dataset.to ?? 1)), duration: Number(e.dataset.for ?? 1.4), ease: "power2.inOut" }, at); break;
          case "tick": t.fromTo(e, { "--on": 0 }, { "--on": 1, duration: 0.3, ease: "back.out(2)" }, at); break;
          default: t.fromTo(e, { autoAlpha: 0, y: 14, scale: 0.97, filter: "blur(5px)" }, { autoAlpha: 1, y: 0, scale: 1, filter: "blur(0px)", duration: 0.5, ease: "power3.out" }, at);
        }
      }
      t.to({}, { duration: hold });
      tl.current = t;
      if (prefersReduced()) {
        t.progress(1, true).pause();
        el.querySelectorAll<HTMLElement>('[data-fx="count"]').forEach((e) => { e.textContent = Number(e.dataset.to).toLocaleString("en-US"); });
        tl.current = null;
        return;
      }
      ScrollTrigger.create({
        trigger: el, start: "top 85%", end: "bottom 10%",
        onToggle: (s) => { state.current.visible = s.isActive; t.paused(!s.isActive || state.current.paused); },
      });
      // Already on screen, as when switching scenes.
      const r = el.getBoundingClientRect();
      state.current.visible = r.top < innerHeight * 0.85 && r.bottom > innerHeight * 0.1;
      t.paused(!state.current.visible || state.current.paused);
    }, el);
    return () => { tl.current = null; ctx.revert(); };
  }, [root, run, hold, loop]);
}
