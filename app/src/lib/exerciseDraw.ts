import { FLOOR, solve, type Figure, type Motion, type Muscle, type Pt } from "./exerciseMotion";

/**
 * Turns a solved figure into simple shapes (lines, circles, rects, paths). The app draws these with
 * react-native-svg; the same shapes can be written out as SVG text to check the poses as images.
 *
 * The character is a lean, muscular athlete drawn like an anime cel: skin with a dark outline, spiky hair,
 * shorts and trainers. Each limb is an anatomical outline (deltoid, biceps and triceps, quads and hamstrings,
 * calf), and the biceps swells as the elbow bends. The far arm and leg are in shadow, so the pose reads in depth.
 */

export type Shape =
  | { t: "line"; a: Pt; b: Pt; w: number; c: string; o?: number }
  | { t: "circle"; p: Pt; r: number; fill: string; stroke?: string; sw?: number; o?: number }
  | { t: "rect"; x: number; y: number; w: number; h: number; r?: number; fill: string; o?: number }
  | { t: "path"; d: string; fill: string; stroke?: string; sw?: number; o?: number };

export interface Palette {
  /** Skin, skin in shadow (the far arm and leg), the lines that define muscles, and the outline. */
  skin: string; skinFar: string; shade: string; line: string;
  /** Shorts (near and far leg), trainers, hair and its sheen, and the glint in the eye. */
  shorts: string; shortsFar: string; shoe: string; hair: string; hairLight: string; eye: string;
  /** Muscles worked: the main ones and the helpers. */
  primary: string; secondary: string;
  /** Weights, their bars and handles, scenery, cables, and the background behind it all. */
  load: string; bar: string; scene: string; cable: string; bg: string;
}

export type Equipment = "barbell" | "dumbbell" | "machine" | "cable" | "bodyweight";
type Ink = (muscle: Muscle) => string | null;
type Side = Extract<Figure, { view: "side" }>;
/** Along a body part: how far along (0 to 1), then how far out on its front and on its back. */
type Profile = [number, number, number][];

const line = (a: Pt, b: Pt, w: number, c: string, o?: number): Shape => ({ t: "line", a, b, w, c, o });
const dot = (p: Pt, r: number, fill: string, o?: number): Shape => ({ t: "circle", p, r, fill, o });
const path = (d: string, fill: string, o?: number, stroke?: string, sw?: number): Shape => ({ t: "path", d, fill, o, stroke, sw });
/** A muscle-definition line. */
const crease = (d: string, pal: Palette): Shape => path(d, "none", 0.9, pal.shade, 0.6);

const n2 = (v: number) => Math.round(v * 100) / 100;
const xy = (p: Pt) => `${n2(p[0])} ${n2(p[1])}`;
const add = (p: Pt, v: Pt, k = 1): Pt => [p[0] + v[0] * k, p[1] + v[1] * k];
const lerp = (a: Pt, b: Pt, f: number): Pt => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
const unit = (a: Pt, b: Pt): Pt => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; };
const left = (u: Pt): Pt => [-u[1], u[0]];
const dotp = (a: Pt, b: Pt) => a[0] * b[0] + a[1] * b[1];
/** How far the far arm and leg sit from the near ones: a little ahead and above, as if seen from slightly in front. */
const DEPTH: Pt = [2.4, -1.3];
const OUTLINE = 1.3;

/** A rounded, tapered part from a to b, `wa` and `wb` wide, as one outline. */
function capsule(a: Pt, b: Pt, wa: number, wb: number): string {
  const n = left(unit(a, b)), ra = n2(wa / 2), rb = n2(wb / 2);
  return `M${xy(add(a, n, ra))}L${xy(add(b, n, rb))}A${rb} ${rb} 0 0 0 ${xy(add(b, n, -rb))}L${xy(add(a, n, -ra))}A${ra} ${ra} 0 0 0 ${xy(add(a, n, ra))}Z`;
}

/** A closed, smooth outline through the points. */
function blob(pts: Pt[]): string {
  const n = pts.length, at = (i: number) => pts[((i % n) + n) % n];
  let d = `M${xy(pts[0])}`;
  for (let i = 0; i < n; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    d += `C${xy([p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6])} ${xy([p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6])} ${xy(p2)}`;
  }
  return d + "Z";
}
const polygon = (pts: Pt[]) => `M${pts.map(xy).join("L")}Z`;

/**
 * A body part's outline from a to b. `side` says which way its front faces: 1 = to the left of a → b, -1 = to the right.
 * Every outline runs the same way round, so several can be joined into one shape.
 */
function part(a: Pt, b: Pt, side: number, prof: Profile, capA: number | null, capB: number | null): string {
  const u = unit(a, b), n = left(u);
  const at = (f: number, off: number) => add(lerp(a, b, f), n, off);
  const pts: Pt[] = [];
  if (capA !== null) pts.push(add(a, u, -capA));
  for (const [f, front, back] of prof) pts.push(at(f, side > 0 ? front : back));
  if (capB !== null) pts.push(add(b, u, capB));
  for (let i = prof.length - 1; i >= 0; i--) pts.push(at(prof[i][0], -(side > 0 ? prof[i][2] : prof[i][1])));
  return blob(pts);
}

/** Which side of a → b the point `towards` is on (1 = left), or `fallback` when it is in line with them. */
function sideOf(a: Pt, b: Pt, towards: Pt, from: Pt, fallback: number): number {
  const d = dotp(unit(from, towards), left(unit(a, b)));
  return Math.abs(d) < 0.1 ? fallback : Math.sign(d);
}

/** Skin (or cloth) with a dark outline round the whole of it, so joined parts show no seam. */
function inked(out: Shape[], d: string, fill: string, pal: Palette) {
  out.push(path(d, pal.line, undefined, pal.line, OUTLINE), path(d, fill));
}

/** How strongly a worked muscle's glow shows: it swells as the rep progresses. */
const halo = (t: number) => n2(0.18 + 0.3 * t);

/** A worked muscle on a limb: its belly between `from` and `to` of a → b, bulging `peak` out on side `n`. */
function belly(out: Shape[], a: Pt, b: Pt, n: Pt, peak: number, color: string | null, t: number, from: number, to: number) {
  if (!color) return;
  const p = add(lerp(a, b, from), n, 0.4), q = add(lerp(a, b, to), n, 0.4), mid = lerp(p, q, 0.5);
  const shape = (outer: number, inner: number) => `M${xy(p)}Q${xy(add(mid, n, outer * 2))} ${xy(q)}Q${xy(add(mid, n, -inner * 2))} ${xy(p)}Z`;
  out.push(path(shape(peak + 1.3, 1.3), color, halo(t)), path(shape(peak - 0.9, 0.3), color, 0.92));
}

/** A worked muscle on the torso: a smooth patch through the points, with a glow. */
function patch(out: Shape[], pts: Pt[], color: string | null, t: number) {
  if (!color) return;
  const c: Pt = [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
  out.push(path(blob(pts.map((p) => add(c, [p[0] - c[0], p[1] - c[1]], 1.3))), color, halo(t)), path(blob(pts), color, 0.92));
}

/** All shapes for one frame. `t` is 0 (start of rep) to 1 (end of rep). */
export function drawFrame(m: Motion, t: number, equipment: Equipment, primary: string[], secondary: string[], pal: Palette): Shape[] {
  const fig = solve(m, t);
  const ink: Ink = (x) => (primary.includes(x) ? pal.primary : secondary.includes(x) ? pal.secondary : null);
  const prop = m.prop ?? (equipment === "bodyweight" ? "none" : equipment === "machine" ? m.machine ?? "machine" : equipment);
  const out: Shape[] = [];

  // The floor, and a soft shadow under the character.
  out.push(line([4, FLOOR + 1.5], [116, FLOOR + 1.5], 1.5, pal.scene));
  const centre = fig.view === "side" ? (fig.hip[0] + fig.shoulder[0]) / 2 : 60;
  out.push(path(`M${n2(centre - 26)} ${FLOOR + 2}Q${n2(centre)} ${FLOOR - 1.5} ${n2(centre + 26)} ${FLOOR + 2}Q${n2(centre)} ${FLOOR + 5.5} ${n2(centre - 26)} ${FLOOR + 2}Z`, pal.scene, 0.7));
  for (const s of m.scene ?? []) {
    if (s.kind === "rect") out.push({ t: "rect", x: s.x, y: s.y, w: s.w, h: s.h, r: s.r, fill: pal.scene });
    else out.push(line(s.from, s.to, s.w ?? 3, pal.scene));
  }

  if (fig.view === "side") drawSide(fig, m, t, prop, ink, pal, out);
  else drawFront(fig, m, t, prop, ink, pal, out);
  return out;
}

function loadPoint(fig: Side, m: Motion): Pt {
  switch (m.loadAt) {
    case "ankle": return fig.ankle;
    case "hip": return [fig.hip[0] + 2, fig.hip[1] - 7];
    case "knee": return [fig.knee[0] - 1, fig.knee[1] - 6];
    default: return fig.hand;
  }
}

// ---------- Anatomy, side on ----------

/** How bent a joint is: 0 = straight, 1 = fully folded. */
function bend(a: Pt, joint: Pt, b: Pt): number {
  const c = dotp(unit(a, joint), unit(joint, b));
  return Math.min(1, Math.acos(Math.max(-1, Math.min(1, c))) / 2.3);
}

interface Arm { d: string; biceps: Pt; triceps: Pt }
/** An arm: the deltoid, a biceps that swells as the elbow bends, the triceps, and a forearm that tapers to the wrist. */
function arm(shoulder: Pt, elbow: Pt, hand: Pt): Arm {
  const k = bend(shoulder, elbow, hand), r = 1 - k;
  const side = sideOf(shoulder, elbow, hand, elbow, -1);
  const upper = part(shoulder, elbow, side, [
    [0.06, 4, 4.3], [0.34, 3.8 + 0.5 * k, 4.3 + 0.5 * r], [0.6, 3.7 + 1.5 * k, 3.6 + 0.3 * r], [0.86, 3.1, 3], [1, 2.9, 2.9],
  ], 3.6, 2.2);
  const fore = part(elbow, hand, sideOf(elbow, hand, shoulder, elbow, -1), [[0, 2.9, 2.9], [0.26, 3.5, 3.3], [0.62, 2.7, 2.5], [1, 2, 1.9]], 2.4, 1);
  const n = left(unit(shoulder, elbow));
  return { d: upper + fore, biceps: [n[0] * side, n[1] * side], triceps: [-n[0] * side, -n[1] * side] };
}

interface Leg { d: string; shorts: string; quads: Pt; hams: Pt; calf: Pt }
/** A leg: quads on the front of the thigh, hamstrings behind, and a calf that bulges high on the back of the shin. */
function leg(hip: Pt, knee: Pt, ankle: Pt): Leg {
  const back = sideOf(hip, knee, ankle, knee, 1);
  const thigh = part(hip, knee, -back, [[0.02, 5.7, 5.6], [0.36, 6.1, 5.5], [0.7, 4.9, 4.3], [1, 3.7, 3.5]], 4.6, 2.8);
  const calfSide = sideOf(knee, ankle, hip, knee, 1);
  const shin = part(knee, ankle, -calfSide, [[0, 3.6, 3.6], [0.3, 3.1, 5], [0.62, 2.5, 3.5], [1, 2.1, 2.2]], 3, 1.4);
  const shorts = part(hip, lerp(hip, knee, 0.4), -back, [[0, 6.5, 6.4], [0.55, 6.9, 6.3], [1, 6.8, 6.2]], 5, null);
  const n = left(unit(hip, knee)), ns = left(unit(knee, ankle));
  return { d: thigh + shin, shorts, quads: [-n[0] * back, -n[1] * back], hams: [n[0] * back, n[1] * back], calf: [ns[0] * calfSide, ns[1] * calfSide] };
}

/** A trainer: the sole is on the side away from the shin. */
function shoe(out: Shape[], knee: Pt, ankle: Pt, toe: Pt, fill: string, pal: Palette) {
  const sole = -sideOf(ankle, toe, knee, ankle, -1);
  inked(out, part(ankle, toe, sole, [[0, 2.9, 2.5], [0.55, 2.8, 2.1], [1, 2.3, 1.5]], 2.6, 1.7), fill, pal);
}

/** The torso, side on, along a spine that can round: a deep chest, a narrow waist, the back and the neck. */
function torso(fig: Side) {
  const { hip, mid, shoulder } = fig;
  // The spine is a curve from hip to shoulder that passes through `mid`.
  const c: Pt = [2 * mid[0] - (hip[0] + shoulder[0]) / 2, 2 * mid[1] - (hip[1] + shoulder[1]) / 2];
  const at = (f: number, off: number): Pt => {
    const g = 1 - f;
    const p: Pt = [g * g * hip[0] + 2 * f * g * c[0] + f * f * shoulder[0], g * g * hip[1] + 2 * f * g * c[1] + f * f * shoulder[1]];
    const tan = unit([0, 0], [2 * g * (c[0] - hip[0]) + 2 * f * (shoulder[0] - c[0]), 2 * g * (c[1] - hip[1]) + 2 * f * (shoulder[1] - c[1])]);
    return add(p, left(tan), off);
  };
  const outline = blob([
    at(-0.2, 0), at(-0.1, 4.3), at(0.1, 4.8), at(0.36, 4.9), at(0.58, 5.5), at(0.78, 7.5), at(0.95, 4.6), at(1.07, 0.6),
    at(1, -4), at(0.85, -6.2), at(0.6, -6), at(0.3, -4.3), at(0.05, -6.1), at(-0.12, -5.2),
  ]);
  const shorts = blob([at(-0.24, 0), at(-0.14, 4.9), at(0, 5.3), at(0.19, 5.3), at(0.19, -5), at(0.02, -6.9), at(-0.14, -5.7)]);
  return { outline, shorts, at };
}

/** The head, side on: a sharp jaw, a stern eye under spiky hair. */
function head(out: Shape[], neck: Pt, c: Pt, pal: Palette) {
  const up = unit(neck, c), f: Pt = [-up[1], up[0]];
  const P = (x: number, y: number): Pt => add(add(c, f, x), up, y);
  inked(out, blob([
    P(0.3, 6), P(4.4, 4.4), P(5.7, 1.6), P(6, -0.3), P(6.9, -1.6), P(5.7, -2.4), P(5.6, -3.8), P(4.6, -6),
    P(1.4, -5.3), P(-1.8, -3.2), P(-5.2, -2.6), P(-6.1, 1.2), P(-4.2, 4.8),
  ]), pal.skin, pal);
  out.push({ t: "circle", p: P(-0.9, -0.9), r: 1.4, fill: pal.skin, stroke: pal.shade, sw: 0.6 });
  out.push(path(polygon([P(3.1, 1), P(5.3, 1.5), P(5.1, 0.3), P(3.5, 0.2)]), pal.line), dot(P(4.6, 0.85), 0.5, pal.eye));
  out.push(line(P(2.9, 2.3), P(5.7, 1.7), 0.8, pal.hair), line(P(4.6, -3.7), P(5.6, -3.6), 0.5, pal.line));
  out.push(path(polygon([
    P(5.9, 3.4), P(7.3, 1.5), P(5.3, 2.7), P(4.2, 1.9), P(3, 3), P(2.2, -0.8), P(0.8, 2.2), P(-2, 1.2), P(-3, -3.6), P(-5, -1.4),
    P(-7.6, -2.6), P(-6.6, 0.6), P(-9, 1.6), P(-7, 3.6), P(-8.6, 6.4), P(-5.2, 6.4), P(-5, 9.6), P(-2.2, 7.8), P(-0.4, 10.6),
    P(1.2, 7.9), P(4, 9.8), P(4.4, 7), P(7.4, 7), P(6.2, 4.8),
  ]), pal.hair, undefined, pal.line, 0.5));
  out.push(line(P(-3.4, 5.4), P(0.4, 6.6), 0.9, pal.hairLight, 0.8));
}

function hand(out: Shape[], p: Pt, fill: string, pal: Palette) {
  // A hand on the floor lies flat; otherwise it is a fist.
  if (p[1] > FLOOR - 1.6) inked(out, capsule([p[0] - 1, p[1] - 0.6], [p[0] + 4.2, p[1] - 0.2], 3, 2.2), fill, pal);
  else out.push({ t: "circle", p, r: 2.5, fill, stroke: pal.line, sw: 0.65 });
}

function drawSide(fig: Side, m: Motion, t: number, prop: string, ink: Ink, pal: Palette, out: Shape[]) {
  const p = loadPoint(fig, m);
  const { hip, knee, ankle, toe, shoulder, neck, headC, elbow } = fig;
  const body = torso(fig);
  const far = (q: Pt) => add(q, DEPTH);

  // A barbell's plate goes behind the character, so it never hides the pose; its bar end is drawn last.
  if (prop === "barbell") {
    out.push({ t: "circle", p, r: 9.5, fill: pal.load, stroke: pal.bar, sw: 0.9 });
    out.push({ t: "circle", p, r: 6, fill: "none", stroke: pal.bar, sw: 0.7, o: 0.6 });
  }
  if (prop === "cable" && m.anchor) {
    out.push(line(m.anchor, p, 1.3, pal.cable));
    out.push(dot(m.anchor, 3, pal.scene));
  }
  if (m.footPlate) {
    const u = unit(hip, ankle), n = left(u);
    const c = add(lerp(ankle, toe, 0.5), u, 4);
    out.push(line(add(c, n, -13), add(c, n, 13), 5, pal.load));
  }

  // The far arm and leg first, in shadow, so they sit behind.
  if (prop === "dumbbell" && !m.loadAt) dumbbell(out, far(fig.hand), pal, 0.75);
  inked(out, arm(far(shoulder), far(elbow), far(fig.hand)).d, pal.skinFar, pal);
  hand(out, far(fig.hand), pal.skinFar, pal);
  const leg2 = fig.leg2 ?? { knee: far(knee), ankle: far(ankle), toe: far(toe) };
  const hip2 = fig.leg2 ? hip : far(hip);
  const farLeg = leg(hip2, leg2.knee, leg2.ankle);
  inked(out, farLeg.d, pal.skinFar, pal);
  inked(out, farLeg.shorts, pal.shortsFar, pal);
  shoe(out, leg2.knee, leg2.ankle, leg2.toe, pal.skinFar, pal);

  // Torso and neck
  inked(out, body.outline + capsule(body.at(0.97, -0.6), add(headC, unit(neck, headC), -3), 6.4, 5.4), pal.skin, pal);
  patch(out, [body.at(0.54, 2), body.at(0.5, 4.7), body.at(0.3, 4.5), body.at(0.1, 4.3), body.at(0.08, 1.8), body.at(0.3, 1.6)], ink("abs"), t);
  patch(out, [body.at(0.92, 2.6), body.at(0.86, 6.2), body.at(0.75, 7), body.at(0.64, 5.4), body.at(0.67, 2.2), body.at(0.8, 1.2)], ink("chest"), t);
  patch(out, [body.at(0.96, -3), body.at(0.82, -5.7), body.at(0.6, -5.5), body.at(0.3, -3.8), body.at(0.32, -1.4), body.at(0.7, -1.6)], ink("back"), t);
  out.push(crease(`M${xy(body.at(0.65, 6.2))}Q${xy(body.at(0.6, 3))} ${xy(body.at(0.72, 0.6))}`, pal));
  for (const f of [0.2, 0.33, 0.46]) out.push(crease(`M${xy(body.at(f, 4.6))}L${xy(body.at(f + 0.01, 2.2))}`, pal));
  out.push(crease(`M${xy(body.at(0.57, 2))}L${xy(body.at(0.1, 2.3))}`, pal));
  out.push(crease(`M${xy(body.at(0.8, -1.6))}Q${xy(body.at(0.5, -0.8))} ${xy(body.at(0.3, -4))}`, pal));

  // Near leg
  const near = leg(hip, knee, ankle);
  inked(out, near.d, pal.skin, pal);
  belly(out, hip, knee, near.quads, 5.2, ink("quads"), t, 0.36, 0.95);
  belly(out, hip, knee, near.hams, 4.6, ink("hamstrings"), t, 0.4, 0.96);
  belly(out, knee, ankle, near.calf, 4.2, ink("calves"), t, 0.04, 0.66);
  out.push(crease(`M${xy(add(lerp(hip, knee, 0.46), near.quads, 2.2))}Q${xy(add(lerp(hip, knee, 0.74), near.quads, 4.4))} ${xy(add(lerp(hip, knee, 0.94), near.quads, 1.4))}`, pal));
  shoe(out, knee, ankle, toe, pal.shoe, pal);
  inked(out, body.shorts + near.shorts, pal.shorts, pal);
  patch(out, [body.at(0.12, -2), body.at(0.1, -5.2), body.at(-0.02, -6), body.at(-0.12, -4.6), body.at(-0.1, -1.4), body.at(0.02, -0.6)], ink("glutes"), t);

  head(out, neck, headC, pal);

  // Near arm
  const a = arm(shoulder, elbow, fig.hand);
  inked(out, a.d, pal.skin, pal);
  belly(out, shoulder, elbow, a.biceps, 3.9, ink("biceps"), t, 0.3, 0.96);
  belly(out, shoulder, elbow, a.triceps, 3.9, ink("triceps"), t, 0.24, 0.96);
  const delts = ink("shoulders");
  const cap = lerp(shoulder, elbow, 0.08), along = unit(shoulder, elbow);
  if (delts) patch(out, [add(cap, along, -3.6), add(add(cap, a.biceps, 3.5), along, -0.6), add(cap, along, 5.2), add(add(cap, a.triceps, 3.8), along, -0.6)], delts, t);
  out.push(crease(`M${xy(add(lerp(shoulder, elbow, 0.26), a.biceps, 3.4))}Q${xy(lerp(shoulder, elbow, 0.5))} ${xy(add(lerp(shoulder, elbow, 0.26), a.triceps, 3.8))}`, pal));
  hand(out, fig.hand, pal.skin, pal);

  // The load
  switch (prop) {
    case "barbell":
      out.push({ t: "circle", p, r: 2.6, fill: pal.bar, stroke: pal.load, sw: 0.9 });
      break;
    case "dumbbell":
      dumbbell(out, p, pal);
      break;
    case "machine":
      out.push({ t: "rect", x: p[0] - 5, y: p[1] - 3.2, w: 10, h: 6.4, r: 3.2, fill: pal.load });
      out.push(dot(p, 1.3, pal.bar));
      break;
    case "cable":
      out.push({ t: "circle", p, r: 2.6, fill: pal.bar, stroke: pal.load, sw: 0.9 });
      break;
    case "wheel":
      out.push({ t: "circle", p: [p[0], p[1] + 4], r: 6, fill: "none", stroke: pal.load, sw: 3 });
      out.push(dot([p[0], p[1] + 4], 1.6, pal.bar));
      break;
  }
}

/** A dumbbell seen end on: a six-sided head. */
function dumbbell(out: Shape[], p: Pt, pal: Palette, o?: number) {
  const pts: Pt[] = [];
  for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; pts.push([p[0] + Math.cos(a) * 5.2, p[1] + Math.sin(a) * 5.2]); }
  out.push(path(polygon(pts), pal.load, o, pal.bar, 0.8));
  out.push(dot(p, 1.5, pal.bar, o));
}

// ---------- Anatomy, from the front ----------

function drawFront(
  fig: Extract<Figure, { view: "front" }>, m: Motion, t: number, prop: string, ink: Ink, pal: Palette, out: Shape[],
) {
  const top = fig.shoulderL[1], bottom = fig.hipL[1];
  const mid = (top + bottom) / 2;
  if (prop === "cable") out.push(line(m.anchor ?? [96, FLOOR - 2], fig.handR, 1.3, pal.cable));

  // Legs: the outer sweep of the quads, a narrow knee, the calf
  for (const [hip, knee, ankle] of [[fig.hipL, fig.kneeL, fig.ankleL], [fig.hipR, fig.kneeR, fig.ankleR]] as const) {
    const side = ankle[0] < 60 ? -1 : 1; // -1 = the figure's right leg, on the left of the picture
    const outer = side > 0 ? -1 : 1; // which side of hip → knee is the outside of the leg
    inked(out,
      part(hip, knee, outer, [[0.02, 5.6, 5], [0.36, 5.8, 4.8], [0.72, 4.4, 3.8], [1, 3.5, 3.3]], 4.4, 2.6)
        + part(knee, ankle, outer, [[0, 3.4, 3.3], [0.3, 4.2, 3.6], [0.65, 2.8, 2.5], [1, 2.1, 2]], 2.8, 1.4),
      pal.skin, pal);
    belly(out, hip, knee, [side, 0], 4.6, ink("quads"), t, 0.4, 0.95);
    belly(out, hip, knee, [-side, 0], 3.4, ink("hamstrings"), t, 0.42, 0.9);
    belly(out, knee, ankle, [side, 0], 3.4, ink("calves"), t, 0.05, 0.62);
    out.push(crease(`M${xy([knee[0] - 2.2, knee[1] - 1.5])}Q${xy([knee[0], knee[1] + 1.2])} ${xy([knee[0] + 2.2, knee[1] - 1.5])}`, pal));
    out.push(crease(`M${xy([lerp(hip, knee, 0.45)[0], lerp(hip, knee, 0.45)[1]])}L${xy([knee[0] + side * 0.3, knee[1] - 3])}`, pal));
    inked(out, capsule([ankle[0], ankle[1] + 0.4], [ankle[0] + side * 4.6, ankle[1] + 1.8], 5.4, 4), pal.shoe, pal);
  }

  // Torso: wide shoulders, the lats tapering to a narrow waist
  inked(out,
    `M45.5 ${top + 1}Q52 ${top - 2.6} 56.4 ${top - 5}L63.6 ${top - 5}Q68 ${top - 2.6} 74.5 ${top + 1}Q74.6 ${n2(mid - 3)} 68.2 ${n2(mid + 5)}L69.6 ${bottom + 3}L50.4 ${bottom + 3}L51.8 ${n2(mid + 5)}Q45.4 ${n2(mid - 3)} 45.5 ${top + 1}Z`
      + capsule([60, top - 3], [60, fig.headC[1] + 4], 6.6, 5.8),
    pal.skin, pal);
  const lats = ink("back");
  if (lats) {
    out.push(path(`M47.3 ${top + 5}Q47.6 ${mid - 1} 52.6 ${mid + 4}L54.6 ${top + 10}Z`, lats, 0.92), path(`M72.7 ${top + 5}Q72.4 ${mid - 1} 67.4 ${mid + 4}L65.4 ${top + 10}Z`, lats, 0.92));
    out.push(path(`M49.5 ${top - 0.6}L56.6 ${top - 4.4}L63.4 ${top - 4.4}L70.5 ${top - 0.6}L60 ${top + 1.6}Z`, lats, 0.92));
  }
  const chest = ink("chest");
  const pec = (s: number) => `M${60 + s * 0.6} ${top + 1.6}L${60 + s * 10} ${top + 1.8}Q${60 + s * 11.6} ${top + 8} ${60 + s * 7} ${top + 10.6}Q${60 + s * 2.4} ${top + 11.4} ${60 + s * 0.6} ${top + 9.6}Z`;
  if (chest) out.push(path(pec(-1), chest, 0.92), path(pec(1), chest, 0.92));
  const abs = ink("abs");
  const row = (bottom - mid + 1) / 3;
  if (abs) for (let i = 0; i < 3; i++) for (const x of [55.2, 60.5]) out.push({ t: "rect", x, y: mid - 0.5 + i * row, w: 4.3, h: row - 1, r: 1.4, fill: abs, o: 0.92 });
  // Definition: under the pecs, down the middle, across the abs
  out.push(crease(`M50 ${top + 8.6}Q54.6 ${top + 12.2} 60 ${top + 10.2}Q65.4 ${top + 12.2} 70 ${top + 8.6}`, pal));
  out.push(crease(`M60 ${top + 2}L60 ${bottom + 1}`, pal));
  for (let i = 0; i < 3; i++) out.push(crease(`M55.4 ${n2(mid + 0.2 + i * row)}L64.6 ${n2(mid + 0.2 + i * row)}`, pal));
  out.push(crease(`M56.6 ${top - 4}L59 ${top + 1.4}M63.4 ${top - 4}L61 ${top + 1.4}`, pal));

  // Shorts
  inked(out, `M50.1 ${bottom - 2.5}L69.9 ${bottom - 2.5}L72.6 ${bottom + 13}L61.4 ${bottom + 13}L60 ${bottom + 8.5}L58.6 ${bottom + 13}L47.4 ${bottom + 13}Z`, pal.shorts, pal);
  const glutes = ink("glutes");
  if (glutes) out.push(dot([54, bottom + 4], 3.4, glutes, 0.92), dot([66, bottom + 4], 3.4, glutes, 0.92));

  headFront(out, fig.headC, pal);

  // Arms
  for (const [s, e, h] of [[fig.shoulderL, fig.elbowL, fig.handL], [fig.shoulderR, fig.elbowR, fig.handR]] as const) {
    const side = s[0] < 60 ? -1 : 1;
    const k = bend(s, e, h);
    const n = left(unit(s, e)), inner = -side; // the biceps faces the body
    inked(out,
      part(s, e, inner, [[0.06, 3.6, 4.6], [0.34, 3.7 + 0.5 * k, 4.4], [0.6, 3.6 + 1.3 * k, 3.5], [0.86, 3, 2.9], [1, 2.8, 2.8]], 3.6, 2.2)
        + part(e, h, inner, [[0, 2.8, 2.8], [0.26, 3.2, 3.4], [0.62, 2.5, 2.6], [1, 1.9, 1.9]], 2.4, 1),
      pal.skin, pal);
    const bi: Pt = [n[0] * inner, n[1] * inner], tri: Pt = [-bi[0], -bi[1]];
    belly(out, s, e, bi, 3.6, ink("biceps"), t, 0.3, 0.95);
    belly(out, s, e, tri, 3.6, ink("triceps"), t, 0.26, 0.95);
    const delts = ink("shoulders");
    const cap = lerp(s, e, 0.06), along = unit(s, e);
    if (delts) patch(out, [add(cap, along, -3.8), add(add(cap, bi, 3.2), along, -0.4), add(cap, along, 5.4), add(add(cap, tri, 4.2), along, -0.4)], delts, t);
    out.push(crease(`M${xy(add(lerp(s, e, 0.24), bi, 3))}Q${xy(lerp(s, e, 0.5))} ${xy(add(lerp(s, e, 0.24), tri, 4))}`, pal));
    out.push({ t: "circle", p: h, r: 2.5, fill: pal.skin, stroke: pal.line, sw: 0.65 });
  }

  // The load
  if (prop === "barbell") {
    const y = fig.handL[1];
    out.push(line([fig.handL[0] - 13, y], [fig.handR[0] + 13, y], 2.4, pal.bar));
    for (const x of [fig.handL[0] - 17, fig.handR[0] + 12]) out.push({ t: "rect", x, y: y - 9.5, w: 5, h: 19, r: 2, fill: pal.load });
  } else if (prop === "dumbbell" || prop === "machine") {
    for (const h of [fig.handL, fig.handR]) {
      out.push({ t: "rect", x: h[0] - 3, y: h[1] - 7, w: 6, h: 4.6, r: 1.6, fill: pal.load }, { t: "rect", x: h[0] - 3, y: h[1] + 2.4, w: 6, h: 4.6, r: 1.6, fill: pal.load });
    }
  } else if (prop === "cable") {
    out.push({ t: "circle", p: fig.handR, r: 2.6, fill: pal.bar, stroke: pal.load, sw: 0.9 });
  }
}

/** The head from the front: a tapered jaw, level stern eyes, spiky hair falling over the brow. */
function headFront(out: Shape[], c: Pt, pal: Palette) {
  const P = (x: number, y: number): Pt => [c[0] + x, c[1] - y];
  inked(out, blob([P(0, 6.2), P(4.6, 4.8), P(5.8, 1), P(5.2, -2.6), P(2.8, -5.8), P(0, -7.2), P(-2.8, -5.8), P(-5.2, -2.6), P(-5.8, 1), P(-4.6, 4.8)]), pal.skin, pal);
  for (const s of [-1, 1]) {
    out.push(path(polygon([P(s * 1.5, -0.9), P(s * 4.3, 0.2), P(s * 4.1, -1.2), P(s * 1.8, -1.5)]), pal.line), dot(P(s * 2.9, -0.8), 0.5, pal.eye));
    out.push(line(P(s * 1.2, 0.3), P(s * 4.5, 1.2), 0.8, pal.hair));
  }
  out.push(line(P(-1.1, -4.7), P(1.1, -4.7), 0.5, pal.line), crease(`M${xy(P(0, -2.1))}L${xy(P(0.6, -2.9))}`, pal));
  out.push(path(polygon([
    P(-5.6, -1.8), P(-6.6, 1.5), P(-8.6, 3), P(-6.6, 4.6), P(-7.6, 7.6), P(-4.4, 7.2), P(-3.4, 10.2), P(-1, 8), P(1.2, 10.8), P(2.6, 7.8),
    P(5.4, 9.6), P(5.6, 6.6), P(8.4, 6.2), P(6.6, 4), P(8.2, 1.6), P(6.2, 1.5), P(5.6, -1.8), P(4.7, 2.4), P(3.5, 0.9), P(2.4, 3.1),
    P(0.7, 1.1), P(-0.6, 3.3), P(-2.5, 1.2), P(-3.4, 3.1), P(-4.8, 1.6),
  ]), pal.hair, undefined, pal.line, 0.5));
  out.push(line(P(-3.6, 6.2), P(0.6, 7.2), 0.9, pal.hairLight, 0.8));
}

/** SVG markup for one frame (used to preview poses outside the app). */
export function toSvg(shapes: Shape[], size = 120, bg = "#0B0F14"): string {
  const parts = shapes.map((s) => {
    if (s.t === "line") return `<line x1="${s.a[0]}" y1="${s.a[1]}" x2="${s.b[0]}" y2="${s.b[1]}" stroke="${s.c}" stroke-width="${s.w}" stroke-linecap="round" opacity="${s.o ?? 1}"/>`;
    if (s.t === "circle") return `<circle cx="${s.p[0]}" cy="${s.p[1]}" r="${s.r}" fill="${s.fill}" stroke="${s.stroke ?? "none"}" stroke-width="${s.sw ?? 0}" opacity="${s.o ?? 1}"/>`;
    if (s.t === "path") return `<path d="${s.d}" fill="${s.fill}" stroke="${s.stroke ?? "none"}" stroke-width="${s.sw ?? 0}" stroke-linejoin="round" stroke-linecap="round" opacity="${s.o ?? 1}"/>`;
    return `<rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" rx="${s.r ?? 0}" fill="${s.fill}" opacity="${s.o ?? 1}"/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="${size}" height="${size}" style="background:${bg}">${parts.join("")}</svg>`;
}
