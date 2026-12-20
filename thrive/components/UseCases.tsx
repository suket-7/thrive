"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { gsap, prefersReduced } from "@/lib/gsap";
import { useStory } from "@/lib/useStory";
import { art, PauseIcon, PlayIcon, ReplayIcon } from "./icons";
import { MealPhoto } from "./MealPhoto";
import { Bar, Composer, SCENES as PHONE_SCENES } from "./scenes";
import { Phone } from "./ui";

/** The meal photo demo uses two phones; every other scene plays inside one. */
const SCENES = [{ id: "photo", name: "Meal photo", icon: "camera" as const, view: null }, ...PHONE_SCENES];
const N = SCENES.length;
const COPIES = 5; // enough repeats to fill a wide screen on both sides
const MID = Math.floor(COPIES / 2);

/** The looping selector. The chosen item rests in the glass pill; the rest shrink and fade towards the edges. */
function Rail({ active, onPick }: { active: number; onPick: (i: number) => void }) {
  const rail = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLDivElement>(null);
  const x = useRef<{ v: number } | null>(null);

  const current = useRef(active);

  const place = useCallback((animate: boolean) => {
    const items = [...rail.current!.querySelectorAll<HTMLElement>(".case")];
    const centers = items.map((e) => e.offsetLeft + e.offsetWidth / 2);
    const period = centers[N] - centers[0];
    const half = rail.current!.clientWidth / 2;
    const paint = () => {
      items.forEach((e, i) => {
        const d = Math.min(1, Math.abs(centers[i] - x.current!.v) / Math.min(half, 640));
        const pull = (centers[i] < x.current!.v ? 1 : -1) * d * d * 46; // closes the gaps left by shrinking
        e.style.transform = `translateX(${half - x.current!.v + pull}px) scale(${1 - 0.3 * d})`;
        e.style.opacity = String(Math.max(0, 1 - d ** 1.7));
        e.style.pointerEvents = d >= 1 ? "none" : "";
      });
    };
    const home = centers[MID * N + current.current];
    const width = items[MID * N + current.current].offsetWidth;
    gsap.killTweensOf([x.current, pill.current]);
    if (!x.current || !animate || prefersReduced()) {
      x.current = { v: home };
      gsap.set(pill.current, { width });
      return paint();
    }
    // Start from whichever repeat of the current spot is closest, so it always takes the short way round.
    x.current.v += Math.round((home - x.current.v) / period) * period;
    gsap.to(x.current, { v: home, duration: 0.9, ease: "power3.out", onUpdate: paint });
    gsap.to(pill.current, { width, duration: 0.9, ease: "power3.out" });
  }, []);

  useEffect(() => { current.current = active; place(true); }, [active, place]);
  // Re-centre without a slide, only when sizes change. This must not run on a new choice, or it would cancel the slide.
  useEffect(() => {
    const again = () => place(false);
    window.addEventListener("resize", again);
    void document.fonts.ready.then(() => { if (rail.current) again(); });
    return () => window.removeEventListener("resize", again);
  }, [place]);

  const center = MID * N + active;
  return (
    <div
      className="rail" ref={rail} role="group" aria-label="Choose a demo"
      onKeyDown={(e) => {
        const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (!by) return;
        e.preventDefault();
        onPick(active + by);
        const next = MID * N + ((active + by + N) % N);
        rail.current!.querySelectorAll<HTMLElement>(".case")[next].focus({ preventScroll: true });
      }}
    >
      <div className="rail-pill" ref={pill}><span className="glass-ring" /></div>
      {Array.from({ length: COPIES * N }, (_, k) => {
        const i = k % N, main = k - center > -N / 2 && k - center <= N / 2; // one copy of each, nearest the pill
        return (
          <button key={k} className="case" data-track="demo-pick" data-track-detail={SCENES[i].name} onClick={() => onPick(i)} tabIndex={k === center ? 0 : -1} aria-hidden={!main || undefined} aria-pressed={main ? i === active : undefined}>
            <em>{art[SCENES[i].icon]}</em>{SCENES[i].name}
          </button>
        );
      })}
    </div>
  );
}

export function UseCases() {
  const [{ active, run }, go] = useState({ active: 0, run: 0 });
  const [paused, setPaused] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const pick = (i: number) => go((s) => ({ active: (i + N) % N, run: s.run + 1 }));
  useStory(stage, { run, paused, onDone: () => pick(active + 1) });
  const scene = SCENES[active];

  return (
    <>
      <Rail active={active} onPick={pick} />
      <div className="demo" data-wide={!scene.view || undefined}>
        <Phone className="ghost ghost-l" /><Phone className="ghost ghost-r" />
        {scene.view ? (
          <Phone className="demo-phone">
            <div className="app" key={run} ref={stage} aria-label={`${scene.name} demo`} role="img">
              <Bar title={scene.name} icon={scene.icon} />
              {scene.view}
              <Composer />
            </div>
          </Phone>
        ) : (
          <div className="duo" key={run} ref={stage} role="img" aria-label="A photo of a salmon dinner becomes a checked list: grilled salmon, mixed salad, and tomato, 460 calories and 41 grams of protein">
            <MealPhoto />
          </div>
        )}
        <div className="demo-fade" />
        <div className="controls">
          <button onClick={() => pick(active)} aria-label="Replay this demo"><ReplayIcon /></button>
          <button onClick={() => setPaused(!paused)} aria-label={paused ? "Play the demos" : "Pause the demos"}>{paused ? <PlayIcon /> : <PauseIcon />}</button>
        </div>
      </div>
    </>
  );
}
