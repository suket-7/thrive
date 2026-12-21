"use client";
import { useEffect, useRef } from "react";
import { gsap, prefersReduced } from "@/lib/gsap";
import { useStory } from "@/lib/useStory";
import { art, type ArtName } from "./icons";
import { Reveal } from "./Motion";
import { CORAL, Count, Fill, GREEN, PINK, Ring } from "./scenes";
import { Chars, More, Phone, Shot } from "./ui";

const SCREENS = [
  ["home", "Home", "Your daily plan, calories, protein, and steps."],
  ["workout", "Workout", "Know exactly what to lift on every set."],
  ["train", "Train", "Follow your plan with animated exercise guides."],
  ["food", "Food", "Track meals, calories, and macros in one place."],
  ["recovery", "Recovery", "Know when to push and when to take it easy."],
  ["progress", "Progress", "See your weight trend beyond daily fluctuations."],
];

export function Gallery() {
  return (
    <section className="gallery">
      <Reveal>
        <h2><Chars lines={["Meet your daily fitness coach."]} /></h2>
        <p className="lead" data-after>See how Thrive helps you train, eat, recover, and stay on track. Screens shown with sample data.</p>
      </Reveal>
      <div className="shots" tabIndex={0} role="group" aria-label="App screenshots">
        {SCREENS.map(([name, title, text]) => (
          <figure key={name}>
            <Phone><Shot name={name} alt={`Thrive ${title} screen`} /></Phone>
            <figcaption><b>{title}</b>{text}</figcaption>
          </figure>
        ))}
      </div>
      <More href="/features">Explore all features</More>
    </section>
  );
}

/** Cards float at slightly different speeds as the page scrolls. Protein matches the sample day in scenes.tsx. */
export function WholeDay() {
  const stage = useRef<HTMLDivElement>(null);
  useStory(stage, { run: 0 });
  useEffect(() => {
    if (prefersReduced()) return;
    const ctx = gsap.context(() => {
      for (const e of gsap.utils.toArray<HTMLElement>("[data-drift]")) {
        const by = Number(e.dataset.drift);
        gsap.fromTo(e, { y: by }, { y: -by, ease: "none", scrollTrigger: { trigger: stage.current, start: "top bottom", end: "bottom top", scrub: 0.6 } });
      }
    }, stage);
    return () => ctx.revert();
  }, []);
  return (
    <section className="day">
      <Reveal>
        <h2><Chars lines={["A plan that adapts to your day."]} /></h2>
        <p className="lead" data-after>An extra walk adjusts your calorie budget. A short night changes your workout. Thrive connects it all.</p>
      </Reveal>
      <div className="board" ref={stage}>
        <div className="w1" data-drift="34"><div className="widget" data-at={0.5}><small>Recovery</small><Ring at={0.8} to={0.71} color={GREEN}><b><Count at={0.8} to={71} /></b></Ring><span>Train as planned</span></div></div>
        <div className="w2" data-drift="62"><div className="widget" data-at={0.9}><small>Romanian deadlift · next set</small><strong>65 kg × 7</strong><span>Same weight, one more rep.</span></div></div>
        <Phone><Shot name="recovery" alt="Thrive recovery screen" /></Phone>
        <div className="w3" data-drift="56"><div className="widget" data-at={0.7}><small>Protein</small><strong><Count at={1} to={89} /> / 150 g</strong><Fill at={1} to={0.593} color={PINK} /><span>61 g to go</span></div></div>
        <div className="w4" data-drift="28"><div className="widget" data-at={1.1}><small>Steps</small><strong><Count at={1.4} to={5200} /></strong><Fill at={1.4} to={0.65} color={CORAL} /><span>Goal 8,000</span></div></div>
      </div>
    </section>
  );
}

const FACTS: [ArtName, string, string][] = [
  ["chart", "Progressive overload", "Thrive recommends more weight when you hit your rep targets and your recovery supports it."],
  ["scales", "Adaptive calorie targets", "Your calorie targets adjust based on your food logs and weight trends, so your plan evolves with you."],
  ["bowl", "Nutrition data", "Track calories, protein, carbs, and fat with estimates based on established food composition databases."],
  ["lock", "Your data, your choice", "Thrive asks for your permission before sharing data with an AI service. You can delete your account directly in the app."],
];

export function Science() {
  const stats = useRef<HTMLUListElement>(null);
  useStory(stats, { run: 0 });
  return (
    <section className="science" id="science">
      <Reveal>
        <h2><Chars lines={["The science behind your plan."]} /></h2>
        <p className="lead" data-after>Understand how Thrive turns your daily data into personalized recommendations.</p>
        <div className="facts">
          {FACTS.map(([icon, title, text]) => <article key={title} data-after><em>{art[icon]}</em><h3>{title}</h3><p>{text}</p></article>)}
        </div>
      </Reveal>
      <ul className="stats" ref={stats}>
        <li><b><Count at={0.1} to={95} /></b>exercises</li>
        <li><b><Count at={0.25} to={12} /></b>training programs</li>
        <li><b><Count at={0.4} to={1} /></b>personalized coach</li>
      </ul>
      <More href="/science">Read the science in full</More>
    </section>
  );
}
