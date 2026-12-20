"use client";
import { useEffect, useRef } from "react";
import { prefersReduced } from "@/lib/gsap";
import { useStory } from "@/lib/useStory";
import { art } from "./icons";
import { Bar, Composer, CORAL, Count, Fill, Iq, Me, PINK, Ring, VIOLET } from "./scenes";
import { Phone } from "./ui";

/** Slow drifting colour with a little film grain, drawn small and scaled up by the browser. */
function Atmosphere() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!, g = c.getContext("2d")!;
    const W = (c.width = 240), H = (c.height = 180);
    const grain = g.createImageData(W, H);
    const blobs = [[255, 196, 174, 0.2, 0.62, 0.62], [255, 214, 196, 0.78, 0.5, 0.6], [214, 205, 246, 0.55, 0.85, 0.6], [196, 218, 247, 0.1, 1, 0.5], [255, 186, 170, 0.95, 0.98, 0.5]];
    const draw = (t: number) => {
      g.fillStyle = "#ffeee7"; g.fillRect(0, 0, W, H);
      blobs.forEach(([r, gr, b, x, y, s], i) => {
        const cx = (x + Math.sin(t / 5200 + i * 2) * 0.12) * W, cy = (y + Math.cos(t / 6400 + i) * 0.08) * H;
        const f = g.createRadialGradient(cx, cy, 0, cx, cy, s * W);
        f.addColorStop(0, `rgba(${r},${gr},${b},.95)`); f.addColorStop(1, `rgba(${r},${gr},${b},0)`);
        g.fillStyle = f; g.fillRect(0, 0, W, H);
      });
      const px = g.getImageData(0, 0, W, H);
      for (let i = 0; i < px.data.length; i += 4) { const n = (Math.random() - 0.5) * 5; for (let k = 0; k < 3; k++) grain.data[i + k] = px.data[i + k] + n; grain.data[i + 3] = 255; }
      g.putImageData(grain, 0, 0);
    };
    draw(0);
    if (prefersReduced()) return;
    let frame = 0, last = 0;
    const loop = (t: number) => { if (t - last > 60) { draw(t); last = t; } frame = requestAnimationFrame(loop); };
    const seen = new IntersectionObserver(([e]) => { cancelAnimationFrame(frame); if (e.isIntersecting) frame = requestAnimationFrame(loop); });
    seen.observe(c);
    return () => { seen.disconnect(); cancelAnimationFrame(frame); };
  }, []);
  return <canvas ref={ref} className="atmosphere" aria-hidden="true" />;
}

/** One message on the left phone; the day on the right phone updates with it. */
export function Continuity() {
  const stage = useRef<HTMLDivElement>(null);
  useStory(stage, { run: 0, loop: true, hold: 4 });
  return (
    <section className="continuity">
      <Atmosphere />
      <h2>Just say it. Thrive logs it.</h2>
      <p>Log meals, track sleep, and get personalized advice in one conversation.</p>
      <div className="pair" ref={stage} role="img" aria-label="A message to the coach adds lunch, calories, protein, and sleep to the day">
        <Phone>
          <div className="app">
            <Bar title="AI coach" icon="spark" />
            <Me at={0.8}>Had a chicken sandwich and a protein shake for lunch. Slept 7 hours.</Me>
            <Iq at={2.2}>Got it. Lunch and 7 hours of sleep logged.</Iq>
            <div className="card row" data-at={2.9}><em>{art.bowl}</em><div><b>Lunch</b><small>640 cal · 58 g protein</small></div></div>
            <div className="card row" data-at={3.3}><em>{art.moon}</em><div><b>Sleep</b><small>7 hr</small></div></div>
            <Iq at={4.6}>You&apos;re at 89 g of your 150 g protein goal. A salmon bowl for dinner would help close the gap.</Iq>
            <Composer />
          </div>
        </Phone>
        <Phone className="pair-front">
          <div className="app">
            <h3 className="app-h">Today</h3>
            <div className="card big">
              <Ring at={3} from={0.147} to={0.414} color={CORAL}><b><Count at={3} from={2047} to={1407} /></b><small>calories left</small></Ring>
            </div>
            <div className="card macros">
              <label>Protein<span><Count at={3} from={31} to={89} /> / 150 g</span></label><Fill at={3} from={0.207} to={0.593} color={PINK} />
              <label>Sleep<span><Count at={3.4} from={0} to={7} /> / 8 hr</span></label><Fill at={3.4} to={0.88} color={VIOLET} />
            </div>
            <div className="card row"><em>{art.roti}</em><div><b>Breakfast</b><small>Greek yogurt, granola</small></div><span>353</span></div>
            <div className="card row" data-at={3.2}><em>{art.bowl}</em><div><b>Lunch</b><small>Chicken sandwich, protein shake</small></div><span>640</span></div>
          </div>
        </Phone>
      </div>
    </section>
  );
}
