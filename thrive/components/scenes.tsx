import type { ReactNode } from "react";
import { art, BackIcon, CheckIcon, MicIcon, UpIcon, type ArtName } from "./icons";

/* Building blocks. `at` is when the element appears, in seconds (see lib/useStory.ts). */
type At = { at: number };
export const Me = ({ at, children }: At & { children: ReactNode }) => <div className="msg me" data-at={at}>{children}</div>;
export const Iq = ({ at, children }: At & { children: ReactNode }) => <div className="msg" data-at={at}>{children}</div>;
export const Count = ({ at, from = 0, to }: At & { from?: number; to: number }) => <span data-at={at} data-fx="count" data-from={from} data-to={to}>{to.toLocaleString("en-US")}</span>;
export const Fill = ({ at, from = 0, to, color }: At & { from?: number; to: number; color: string }) => (
  <i className="fill"><i data-at={at} data-fx="fill" data-from={from} data-to={to} style={{ background: color, transform: `scaleX(${to})` }} /></i>
);
export function Ring({ at, from = 0, to, color, children }: At & { from?: number; to: number; color: string; children: ReactNode }) {
  return (
    <div className="dial">
      <svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="43" /><circle cx="50" cy="50" r="43" pathLength={100} strokeDasharray="100" strokeDashoffset={100 * (1 - to)} style={{ stroke: color }} data-at={at} data-fx="draw" data-from={from} data-to={to} /></svg>
      <div>{children}</div>
    </div>
  );
}
export const Bar = ({ title, icon }: { title: string; icon: ArtName }) => (
  <div className="app-bar"><span className="app-round"><BackIcon /></span><span className="app-title"><em>{art[icon]}</em>{title}</span><span className="app-round app-blank" /></div>
);
export const Composer = () => <div className="composer"><span className="app-round"><MicIcon /></span><span>Ask your coach</span><span className="app-round send"><UpIcon /></span></div>;

const Set = ({ n, kg, reps, at }: At & { n: number; kg: string; reps: number }) => (
  <div className="set"><b>{n}</b><span>{kg}</span><span>{reps}</span><i className="tick" data-at={at} data-fx="tick"><CheckIcon /></i></div>
);
/* The app's own colours for protein, carbs, fat, calories, "doing well" and sleep. */
export const PINK = "#a63e62", BLUE = "#2b7772", GOLD = "#8f620c", CORAL = "#ee7650", GREEN = "#26724f", VIOLET = "#8c4c78";

/** Sample data for the US site: 2,400 cal and 150 g protein a day, breakfast 353 cal / 31 g, lunch 640 cal / 58 g. */
export const SCENES: { id: string; name: string; icon: ArtName; view: ReactNode }[] = [
  {
    id: "workouts", name: "Workouts", icon: "dumbbell", view: (
      <>
        <div className="card" data-at={0.3}>
          <p className="name">Back Squat</p><small className="coral">Quads, Glutes</small>
          <p className="note">Last time: 60×8 · 60×8 · 60×8</p>
          <p className="violet" data-at={1.1}>You hit your rep target. Go up to 65 kg.</p>
          <div className="set head"><b>Set</b><span>kg</span><span>Reps</span><i /></div>
          <Set n={1} kg="65" reps={5} at={2.2} /><Set n={2} kg="65" reps={5} at={3.3} /><Set n={3} kg="65" reps={5} at={4.4} />
        </div>
        <div className="card row" data-at={5}><em>{art.dumbbell}</em><div><b>All sets done</b><small>Next: Barbell Bench Press</small></div></div>
      </>
    ),
  },
  {
    id: "food", name: "Nutrition", icon: "bowl", view: (
      <>
        <Me at={0.4}>Had a chicken sandwich and a protein shake for lunch</Me>
        <Iq at={1.5}>Got it. Lunch logged.</Iq>
        <div className="card" data-at={2.4}>
          <div className="split">
            <Ring at={2.8} from={0.147} to={0.414} color={CORAL}><b><Count at={2.8} from={2047} to={1407} /></b><small>calories left</small></Ring>
            <div className="macros">
              <label>Protein<span><Count at={2.8} from={31} to={89} /> g</span></label><Fill at={2.8} from={0.207} to={0.593} color={PINK} />
              <label>Carbs<span><Count at={2.8} from={35} to={92} /> g</span></label><Fill at={2.8} from={0.13} to={0.34} color={BLUE} />
              <label>Fat<span><Count at={2.8} from={10} to={30} /> g</span></label><Fill at={2.8} from={0.125} to={0.375} color={GOLD} />
            </div>
          </div>
        </div>
        <div className="card row" data-at={4.2}><em>{art.roti}</em><div><b>Chicken sandwich</b><small>1 sandwich · 8 oz</small></div><span>440</span></div>
        <div className="card row" data-at={4.6}><em>{art.bowl}</em><div><b>Protein shake</b><small>1 shake · 12 fl oz</small></div><span>200</span></div>
      </>
    ),
  },
  {
    id: "scan", name: "Barcode scan", icon: "scan", view: (
      <>
        <div className="scanner" data-at={0.2}>
          <svg viewBox="0 0 120 60" aria-hidden="true">{[4, 9, 12, 19, 23, 30, 34, 37, 45, 50, 56, 60, 67, 72, 75, 83, 88, 94, 98, 105, 111, 115].map((x, i) => <rect key={x} x={x} width={i % 3 ? 1.6 : 3.2} height="60" />)}</svg>
          <i className="beam" />
        </div>
        <p className="hint" data-at={0.6}>Point at the barcode</p>
        <div className="card" data-at={2.4}>
          <p className="name">Greek Yogurt (plain)</p><small>1 container · 6 oz</small>
          <div className="trio">
            <div><b><Count at={2.8} to={124} /></b><small>cal</small></div><div><b><Count at={2.8} to={17} /> g</b><small>protein</small></div><div><b><Count at={2.8} to={7} /> g</b><small>carbs</small></div>
          </div>
        </div>
        <div className="cta" data-at={4}>Added to snacks</div>
      </>
    ),
  },
  {
    id: "sleep", name: "Sleep", icon: "moon", view: (
      <>
        <div className="card" data-at={0.3}>
          <small>Last 7 nights</small><p className="name">7 hr 18 min average</p>
          <div className="nights">{[82, 91, 74, 96, 88, 70, 94].map((h, i) => <div key={i}><i data-at={0.8 + i * 0.16} style={{ height: `${h}%` }} /><small>{"SMTWTFS"[i]}</small></div>)}</div>
        </div>
        <div className="card split" data-at={2.8}>
          <Ring at={3} to={0.72} color={CORAL}><b><Count at={3} to={72} /></b><small>Sleep score</small></Ring>
          <div><small>Weekly sleep debt</small><p className="name" style={{ color: GOLD }}>4 hr 36 min</p></div>
        </div>
        <Iq at={4.6}>Lights out a little earlier tonight and you&apos;ll start paying it back.</Iq>
      </>
    ),
  },
  {
    id: "recovery", name: "Recovery", icon: "heart", view: (
      <>
        <div className="big" data-at={0.3}><Ring at={0.7} to={0.71} color={GREEN}><b><Count at={0.7} to={71} /></b><small>recovery</small></Ring></div>
        <h3 data-at={1.8}>Train as planned</h3>
        <div className="card macros" data-at={2.5}>
          <label>Sleep<span>35%</span></label><Fill at={2.8} to={0.88} color={VIOLET} />
          <label>How you feel<span>35%</span></label><Fill at={3} to={0.75} color={GREEN} />
          <label>Training load</label><Fill at={3.2} to={0.55} color={CORAL} />
          <label>Food</label><Fill at={3.4} to={0.62} color={PINK} />
        </div>
      </>
    ),
  },
  {
    id: "runs", name: "Runs & walks", icon: "shoe", view: (
      <>
        <div className="map" data-at={0.2}>
          <svg viewBox="0 0 300 260" aria-hidden="true">
            <g className="roads"><path d="M-10 60 310 30M-10 140l320-20M-10 215l320 10M60-10l-15 280M140-10l10 280M235-10l-10 280" /></g>
            <path className="lake" d="M165 135c25-12 48 0 46 24s-30 34-48 22-22-35 2-46" />
            <path className="route" pathLength={100} strokeDasharray="100" d="M52 212C48 170 60 120 55 62c40-10 60-8 88-12 30 0 60-10 88-6 2 50-4 70-2 112 0 40-30 56-80 60-40 2-60 0-97-4" data-at={0.7} data-fx="draw" data-for={2.8} />
          </svg>
        </div>
        <div className="card trio" data-at={0.9}>
          <div><b>2.0</b><small>mi</small></div><div><b><Count at={0.9} to={22} /></b><small>min</small></div><div><b>11:04</b><small>per mi</small></div>
        </div>
        <div className="card row" data-at={4}><em>{art.shoe}</em><div><b>Evening run</b><small>Added to today&apos;s calories</small></div><span>earned</span></div>
      </>
    ),
  },
  {
    id: "coach", name: "AI coach", icon: "spark", view: (
      <>
        <Me at={0.4}>Any dinner ideas to hit my protein goal?</Me>
        <Iq at={1.7}>You have 61 g of protein left today.</Iq>
        <Iq at={2.7}>A grilled salmon rice bowl would help close the gap.</Iq>
        <Me at={4.1}>And if I skip the gym today?</Me>
        <Iq at={5.3}>No problem. Workout B will be waiting tomorrow.</Iq>
      </>
    ),
  },
];
