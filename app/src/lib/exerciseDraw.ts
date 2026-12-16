import { FLOOR, solve, type Figure, type Motion, type Muscle, type Pt } from "./exerciseMotion";

/**
 * Turns a solved figure into simple shapes (lines, circles, rects). The app draws these with
 * react-native-svg; the same shapes can be written out as SVG text to check the poses as images.
 */

export type Shape =
  | { t: "line"; a: Pt; b: Pt; w: number; c: string; o?: number }
  | { t: "circle"; p: Pt; r: number; fill: string; stroke?: string; sw?: number; o?: number }
  | { t: "rect"; x: number; y: number; w: number; h: number; r?: number; fill: string; o?: number }
  | { t: "path"; d: string; fill: string; o?: number };

export interface Palette {
  /** The character: its shell, the shaded far side, joints, visor and eyes. */
  body: string; far: string; joint: string; visor: string; eye: string;
  /** Muscles worked: the main ones and the helpers. */
  primary: string; secondary: string;
  load: string; scene: string; cable: string; bg: string;
}

export type Equipment = "barbell" | "dumbbell" | "machine" | "cable" | "bodyweight";
type Ink = (muscle: Muscle) => string | null;

const line = (a: Pt, b: Pt, w: number, c: string, o?: number): Shape => ({ t: "line", a, b, w, c, o });
const dot = (p: Pt, r: number, fill: string, o?: number): Shape => ({ t: "circle", p, r, fill, o });
const path = (d: string, fill: string, o?: number): Shape => ({ t: "path", d, fill, o });

const n2 = (v: number) => Math.round(v * 100) / 100;
const xy = (p: Pt) => `${n2(p[0])} ${n2(p[1])}`;
const add = (p: Pt, v: Pt, k = 1): Pt => [p[0] + v[0] * k, p[1] + v[1] * k];
const lerp = (a: Pt, b: Pt, f: number): Pt => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
const unit = (a: Pt, b: Pt): Pt => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; };
/** The front of a limb running a → b (from the body outwards), for a figure facing right. */
const front = (a: Pt, b: Pt): Pt => { const u = unit(a, b); return [u[1], -u[0]]; };

/** A rounded, tapered body part from a to b, `wa` and `wb` wide. */
function limb(out: Shape[], a: Pt, b: Pt, wa: number, wb: number, fill: string) {
  const u = unit(a, b);
  const n: Pt = [-u[1], u[0]];
  out.push(path(`M${xy(add(a, n, wa / 2))}L${xy(add(b, n, wb / 2))}L${xy(add(b, n, -wb / 2))}L${xy(add(a, n, -wa / 2))}Z`, fill));
  out.push(dot(a, wa / 2, fill), dot(b, wb / 2, fill));
}

/**
 * A muscle on a body part: a belly-shaped patch between fractions `from` and `to` of a → b, on the side `n`
 * points to. It glows harder as the rep progresses (`t`).
 */
function muscle(out: Shape[], a: Pt, b: Pt, n: Pt, width: number, color: string | null, t: number, from = 0.1, to = 0.9) {
  if (!color) return;
  const p = add(lerp(a, b, from), n, width * 0.12);
  const q = add(lerp(a, b, to), n, width * 0.12);
  const mid = lerp(p, q, 0.5);
  const belly = (outer: number, inner: number) => `M${xy(p)}Q${xy(add(mid, n, outer))} ${xy(q)}Q${xy(add(mid, n, inner))} ${xy(p)}Z`;
  out.push(path(belly(width * 1.15, -width * 0.55), color, n2(0.16 + 0.26 * t)));
  out.push(path(belly(width * 0.72, -width * 0.2), color));
}

/** All shapes for one frame. `t` is 0 (start of rep) to 1 (end of rep). */
export function drawFrame(m: Motion, t: number, equipment: Equipment, primary: string[], secondary: string[], pal: Palette): Shape[] {
  const fig = solve(m, t);
  const ink: Ink = (x) => (primary.includes(x) ? pal.primary : secondary.includes(x) ? pal.secondary : null);
  const prop = m.prop ?? (equipment === "bodyweight" ? "none" : equipment);
  const out: Shape[] = [];

  // The floor, and a soft shadow under the character.
  out.push(line([4, FLOOR + 1.5], [116, FLOOR + 1.5], 1.5, pal.scene));
  const centre = fig.view === "side" ? fig.hip[0] : 60;
  out.push(path(`M${centre - 24} ${FLOOR + 2}Q${centre} ${FLOOR - 2} ${centre + 24} ${FLOOR + 2}Q${centre} ${FLOOR + 6} ${centre - 24} ${FLOOR + 2}Z`, pal.scene, 0.6));
  for (const s of m.scene ?? []) {
    if (s.kind === "rect") out.push({ t: "rect", x: s.x, y: s.y, w: s.w, h: s.h, r: s.r, fill: pal.scene });
    else out.push(line(s.from, s.to, s.w ?? 3, pal.scene));
  }

  if (fig.view === "side") drawSide(fig, m, t, prop, ink, pal, out);
  else drawFront(fig, m, t, prop, ink, pal, out);
  return out;
}

function loadPoint(fig: Extract<Figure, { view: "side" }>, m: Motion): Pt {
  switch (m.loadAt) {
    case "ankle": return fig.ankle;
    case "hip": return [fig.hip[0] + 2, fig.hip[1] - 6];
    case "knee": return [fig.knee[0], fig.knee[1] - 4];
    default: return fig.hand;
  }
}

/** The robot's head, side on: shell, visor and a glowing eye on the side it faces, and an antenna. */
function head(out: Shape[], neck: Pt, c: Pt, pal: Palette) {
  const up = unit(neck, c);
  const f: Pt = [-up[1], up[0]];
  out.push(line(add(c, up, 6), add(c, up, 10.5), 1.2, pal.joint));
  out.push(dot(add(c, up, 10.5), 1.5, pal.eye));
  out.push(dot(c, 7, pal.body));
  out.push(line(add(c, f, 1), add(c, f, 5.4), 5, pal.visor));
  out.push(dot(add(c, f, 4.6), 1.3, pal.eye));
  out.push(dot(add(c, f, -3), 1.8, pal.joint));
}

function drawSide(
  fig: Extract<Figure, { view: "side" }>, m: Motion, t: number, prop: string, ink: Ink, pal: Palette, out: Shape[],
) {
  const p = loadPoint(fig, m);
  const { hip, knee, ankle, toe, mid, shoulder, neck, headC, elbow, hand } = fig;

  // Far leg first, so it sits behind.
  if (fig.leg2) {
    limb(out, hip, fig.leg2.knee, 9, 6.5, pal.far);
    limb(out, fig.leg2.knee, fig.leg2.ankle, 6, 4, pal.far);
    limb(out, fig.leg2.ankle, fig.leg2.toe, 4.5, 3.5, pal.far);
  }
  if (prop === "cable" && m.anchor) {
    out.push(line(m.anchor, p, 1.5, pal.cable));
    out.push(dot(m.anchor, 3, pal.scene));
  }
  if (m.footPlate) {
    const dx = ankle[0] - hip[0], dy = ankle[1] - hip[1];
    const d = Math.hypot(dx, dy) || 1;
    const nx = -dy / d, ny = dx / d; // perpendicular to the leg
    const c: Pt = [(ankle[0] + toe[0]) / 2 + (dx / d) * 2.5, (ankle[1] + toe[1]) / 2 + (dy / d) * 2.5];
    out.push(line([c[0] - nx * 14, c[1] - ny * 14], [c[0] + nx * 14, c[1] + ny * 14], 5, pal.load));
  }

  const torsoFront = front(mid, hip); // hip is "outwards" from the chest, so this is the belly side
  const back: Pt = [-torsoFront[0], -torsoFront[1]];

  // Torso
  limb(out, hip, mid, 10, 10, pal.body);
  limb(out, mid, shoulder, 10, 12.5, pal.body);
  muscle(out, mid, hip, torsoFront, 6, ink("abs"), t, 0, 0.85);
  muscle(out, shoulder, mid, torsoFront, 7.5, ink("chest"), t, 0.05, 0.85);
  muscle(out, shoulder, hip, back, 7, ink("back"), t, 0.08, 0.72);
  out.push(dot(mid, 1.6, pal.joint));

  // Near leg
  const thighFront = front(hip, knee), shinFront = front(knee, ankle);
  limb(out, hip, knee, 9.5, 6.5, pal.body);
  limb(out, knee, ankle, 6, 4, pal.body);
  limb(out, ankle, toe, 4.5, 3.5, pal.joint);
  muscle(out, hip, knee, thighFront, 6, ink("quads"), t);
  muscle(out, hip, knee, [-thighFront[0], -thighFront[1]], 5.5, ink("hamstrings"), t, 0.2, 0.95);
  muscle(out, knee, ankle, [-shinFront[0], -shinFront[1]], 4.5, ink("calves"), t, 0.05, 0.6);
  const glutes = ink("glutes");
  if (glutes) {
    const g = add(add(hip, back, 2.6), unit(mid, hip), 1);
    out.push(dot(g, 7, glutes, n2(0.16 + 0.26 * t)), dot(g, 4.8, glutes));
  }
  out.push(dot(knee, 1.7, pal.joint));

  limb(out, shoulder, neck, 4.5, 4, pal.joint);
  head(out, neck, headC, pal);

  // Near arm
  const armFront = front(shoulder, elbow);
  // A dark edge keeps the near arm readable where it crosses the body.
  limb(out, shoulder, elbow, 8.6, 7, pal.joint);
  limb(out, elbow, hand, 7, 5.2, pal.joint);
  limb(out, shoulder, elbow, 6.8, 5.2, pal.body);
  limb(out, elbow, hand, 5.2, 3.6, pal.body);
  muscle(out, shoulder, elbow, armFront, 5.6, ink("biceps"), t, 0.18, 0.92);
  muscle(out, shoulder, elbow, [-armFront[0], -armFront[1]], 5.6, ink("triceps"), t, 0.15, 0.92);
  const delts = ink("shoulders");
  if (delts) out.push(dot(shoulder, 6.8, delts, n2(0.16 + 0.26 * t)), dot(shoulder, 4.4, delts));
  else out.push(dot(shoulder, 2.4, pal.joint));
  out.push(dot(elbow, 1.6, pal.joint), dot(hand, 2.4, pal.joint));

  // The load
  switch (prop) {
    case "barbell":
      out.push({ t: "circle", p, r: 8.5, fill: pal.load, stroke: pal.bg, sw: 1, o: 0.92 });
      out.push(dot(p, 2, pal.bg));
      break;
    case "dumbbell":
      out.push({ t: "circle", p, r: 4.5, fill: pal.load, stroke: pal.bg, sw: 1 });
      break;
    case "machine":
      out.push({ t: "rect", x: p[0] - 4.5, y: p[1] - 3, w: 9, h: 6, r: 2, fill: pal.load });
      break;
    case "cable":
      out.push(dot(p, 2.5, pal.load));
      break;
    case "wheel":
      out.push({ t: "circle", p: [p[0], p[1] + 4], r: 6, fill: "none", stroke: pal.load, sw: 3 });
      break;
  }
}

function drawFront(
  fig: Extract<Figure, { view: "front" }>, m: Motion, t: number, prop: string, ink: Ink, pal: Palette, out: Shape[],
) {
  const top = fig.shoulderL[1], bottom = fig.hipL[1];
  const mid = (top + bottom) / 2;
  if (prop === "cable" && m.anchor) out.push(line(m.anchor, fig.handR, 1.5, pal.cable));
  else if (prop === "cable") out.push(line([92, FLOOR - 2], fig.handR, 1.5, pal.cable));

  // Legs
  for (const [hip, knee, ankle] of [[fig.hipL, fig.kneeL, fig.ankleL], [fig.hipR, fig.kneeR, fig.ankleR]] as const) {
    const side = ankle[0] < 60 ? -1 : 1;
    limb(out, hip, knee, 9.5, 6.5, pal.body);
    limb(out, knee, ankle, 6, 4, pal.body);
    limb(out, ankle, [ankle[0] + side * 4, ankle[1] + 2], 4.5, 3.5, pal.joint);
    muscle(out, hip, knee, [side, 0], 5.5, ink("quads"), t);
    muscle(out, hip, knee, [-side, 0], 3.6, ink("hamstrings"), t, 0.15, 0.85);
    muscle(out, knee, ankle, [side, 0], 3.8, ink("calves"), t, 0.05, 0.6);
    const glutes = ink("glutes");
    if (glutes) out.push(dot([hip[0] + side * 2, hip[1] + 1], 3.8, glutes));
    out.push(dot(knee, 1.7, pal.joint));
  }

  // Torso: wide at the shoulders, narrow at the waist
  out.push(path(`M47 ${top}Q60 ${top - 4} 73 ${top}L68 ${mid}L69 ${bottom + 2}Q60 ${bottom + 5} 51 ${bottom + 2}L52 ${mid}Z`, pal.body));
  const lats = ink("back");
  if (lats) {
    out.push(path(`M48 ${top + 2}L53 ${mid + 1}L56 ${top + 9}Z`, lats), path(`M72 ${top + 2}L67 ${mid + 1}L64 ${top + 9}Z`, lats));
    out.push(path(`M50 ${top}L60 ${top - 7}L70 ${top}L60 ${top + 3}Z`, lats));
  }
  const chest = ink("chest");
  if (chest) out.push(path(`M59 ${top + 2}L50 ${top + 2}Q50 ${top + 12} 59 ${top + 10}Z`, chest), path(`M61 ${top + 2}L70 ${top + 2}Q70 ${top + 12} 61 ${top + 10}Z`, chest));
  const abs = ink("abs");
  if (abs) {
    const h = (bottom - mid) / 3;
    for (let i = 0; i < 3; i++) out.push({ t: "rect", x: 55, y: mid + i * h, w: 4.4, h: h - 1, r: 1, fill: abs }, { t: "rect", x: 60.6, y: mid + i * h, w: 4.4, h: h - 1, r: 1, fill: abs });
  }
  limb(out, fig.neck, [60, top - 1], 4.5, 4.5, pal.joint);

  // Head, facing the viewer
  const c = fig.headC;
  out.push(line([c[0], c[1] - 6], [c[0], c[1] - 10.5], 1.2, pal.joint), dot([c[0], c[1] - 10.5], 1.5, pal.eye), dot(c, 7, pal.body));
  out.push({ t: "rect", x: c[0] - 5, y: c[1] - 2.5, w: 10, h: 4.6, r: 2.3, fill: pal.visor });
  out.push(dot([c[0] - 2, c[1] - 0.2], 1.1, pal.eye), dot([c[0] + 2, c[1] - 0.2], 1.1, pal.eye));

  // Arms
  for (const [s, e, h] of [[fig.shoulderL, fig.elbowL, fig.handL], [fig.shoulderR, fig.elbowR, fig.handR]] as const) {
    const side = s[0] < 60 ? -1 : 1;
    const u = unit(s, e);
    const outer: Pt = side > 0 ? [u[1], -u[0]] : [-u[1], u[0]];
    limb(out, s, e, 6.5, 5, pal.body);
    limb(out, e, h, 5, 3.5, pal.body);
    muscle(out, s, e, [-outer[0], -outer[1]], 4, ink("biceps"), t, 0.2, 0.9);
    muscle(out, s, e, outer, 4, ink("triceps"), t, 0.2, 0.9);
    const delts = ink("shoulders");
    if (delts) out.push(dot(s, 6.8, delts, n2(0.16 + 0.26 * t)), dot(s, 4.4, delts));
    else out.push(dot(s, 2.4, pal.joint));
    out.push(dot(e, 1.6, pal.joint), dot(h, 2.4, pal.joint));
  }

  // The load
  if (prop === "barbell") {
    out.push(line([fig.handL[0] - 12, fig.handL[1]], [fig.handR[0] + 12, fig.handR[1]], 3, pal.load));
    out.push({ t: "rect", x: fig.handL[0] - 16, y: fig.handL[1] - 8, w: 4, h: 16, r: 1, fill: pal.load });
    out.push({ t: "rect", x: fig.handR[0] + 12, y: fig.handR[1] - 8, w: 4, h: 16, r: 1, fill: pal.load });
  } else if (prop === "dumbbell" || prop === "machine") {
    for (const h of [fig.handL, fig.handR]) out.push({ t: "rect", x: h[0] - 2.5, y: h[1] - 6, w: 5, h: 12, r: 2, fill: pal.load });
  } else if (prop === "cable") {
    out.push(dot(fig.handR, 2.5, pal.load));
  }
}

/** SVG markup for one frame (used to preview poses outside the app). */
export function toSvg(shapes: Shape[], size = 120, bg = "#0B0F14"): string {
  const parts = shapes.map((s) => {
    if (s.t === "line") return `<line x1="${s.a[0]}" y1="${s.a[1]}" x2="${s.b[0]}" y2="${s.b[1]}" stroke="${s.c}" stroke-width="${s.w}" stroke-linecap="round" opacity="${s.o ?? 1}"/>`;
    if (s.t === "circle") return `<circle cx="${s.p[0]}" cy="${s.p[1]}" r="${s.r}" fill="${s.fill}" stroke="${s.stroke ?? "none"}" stroke-width="${s.sw ?? 0}" opacity="${s.o ?? 1}"/>`;
    if (s.t === "path") return `<path d="${s.d}" fill="${s.fill}" opacity="${s.o ?? 1}"/>`;
    return `<rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" rx="${s.r ?? 0}" fill="${s.fill}" opacity="${s.o ?? 1}"/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="${size}" height="${size}" style="background:${bg}">${parts.join("")}</svg>`;
}
