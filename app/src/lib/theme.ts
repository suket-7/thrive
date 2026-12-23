/**
 * The app's two looks. `colors`, `pastel`, `deep`, `section`, `floating` and `glass` always hold the look in use: lib/appearance.ts
 * swaps their contents and redraws the screens. So read them while drawing, never into a constant at the top of a
 * file; for a style sheet there, use `themed`.
 */
export type Scheme = "light" | "dark";

/**
 * Thrive's palette. The tints come from the brand picture (pink, coral, amber, mauve, teal); the ink, the coral and the
 * warm charcoal from movewiththrive.com.
 */
const light = {
  colors: {
    bg: "#FBF6F3",
    /** Frosted: the page's colour shows through. Never use it over moving content; that's what `surface` is for. */
    card: "rgba(255, 255, 255, 0.68)",
    cardBorder: "rgba(255, 255, 255, 0.9)",
    /** Fields, chips and rows inside a card. */
    cardAlt: "rgba(84, 48, 36, 0.055)",
    border: "rgba(64, 38, 30, 0.1)",
    /** Solid panels that sit over other content (sheets, dialogs, input bars). */
    surface: "#FFFBF9",
    surfaceBorder: "#F3E7E1",
    inputBorder: "rgba(64, 38, 30, 0.12)",
    /** Quieter buttons. */
    secondary: "rgba(255, 255, 255, 0.72)",
    skeleton: "#F1E6E0",
    /** The unfilled part of a scale, and sheet handles. */
    track: "#E8DAD3",
    /** Unfilled shapes on a pastel tile, and the faintest ones. */
    shade: "rgba(64, 38, 30, 0.13)",
    shadeFaint: "rgba(64, 38, 30, 0.06)",
    /** Icon circles and labels on a pastel tile. */
    badge: "rgba(255, 255, 255, 0.82)",
    glass: "rgba(255, 255, 255, 0.66)",
    text: "#1F1917",
    muted: "#635752",
    /** Hints and inactive icons. Still readable on a card. */
    faint: "#6C5F5A",
    /** Warm ink (the brand coral in the dark): main buttons and whatever is selected. */
    primary: "#1F1917",
    /** Tinted background behind ink highlights. */
    primarySoft: "#FCE4DA",
    /** Text on top of the primary color. */
    onPrimary: "#FFFFFF",
    overlay: "rgba(48, 28, 22, 0.32)",
    /** Covers the page during a celebration. */
    veil: "rgba(251, 246, 243, 0.9)",
    /** The brand coral, deep enough to read as text: the open tab, links and highlights. */
    accent: "#A93C24",
    /** "You're doing well": high recovery and targets met. */
    good: "#26724F",
    onGood: "#FFFFFF",
    warn: "#985800",
    danger: "#C22B40",
    protein: "#A63E62",
    carbs: "#2B7772",
    fat: "#8F620C",
    /** Calories. */
    energy: "#EE7650",
    water: "#3A9198",
    coach: "#8A4F86",
    /** The box the exercise robot stands in, its floor, and the weights it lifts. */
    stage: "#F6E8E1",
    stageFloor: "#DCC6BC",
    load: "#2B211E",
  },
  /** Soft fills for tiles and icon circles. */
  pastel: { sky: "#D8ECE9", lilac: "#F1DFE9", sage: "#DDEBDD", peach: "#FDE0D3", butter: "#FBEACB", rose: "#FADCE2" },
  /** The strong version of each, for lines, bars and small text on top of it. */
  deep: { sky: "#23706B", lilac: "#8C4C78", sage: "#39714F", peach: "#A6431E", butter: "#85590A", rose: "#A63E62" },
  /** The brand picture's light, washing over every page. */
  wash: { pink: "#F59AB4", amber: "#F6BE78", coral: "#FF9A7C", teal: "#6FB5AD", mauve: "#C99ABF", strength: 0.46 },
  /** Low to high on the dotted scale. */
  heat: ["#F3C77F", "#F3AE6C", "#F0946B", "#E37870", "#C85C79", "#8F4674"],
  /** The soft shadow under things that float. */
  floating: { borderWidth: 1, borderColor: "rgba(255, 255, 255, 0.9)", boxShadow: "0px 16px 32px -14px rgba(92, 44, 30, 0.3), 0px 4px 10px -5px rgba(92, 44, 30, 0.14)" },
  /** Liquid Glass: how see-through it is (`solid` where the phone can't blur), its lit rim, and the light inside its edge. */
  glass: {
    fill: "rgba(255, 252, 250, 0.52)", solid: "rgba(255, 251, 249, 0.93)", rim: "rgba(255, 255, 255, 0.92)",
    edge: "inset 0px 1px 3px rgba(255, 255, 255, 0.95), inset 0px -4px 8px rgba(255, 255, 255, 0.6), inset 0px 0px 14px rgba(240, 214, 204, 0.4)",
    /** For cards and tiles, which don't float: only a lit top edge and a hint of depth. */
    card: "inset 0px 1px 1px rgba(255, 255, 255, 0.95), 0px 14px 28px -22px rgba(92, 44, 30, 0.35)",
    tile: "inset 0px 1px 1px rgba(255, 255, 255, 0.9), inset 0px -20px 32px -18px rgba(255, 255, 255, 0.65)",
    button: "inset 0px 1px 3px rgba(255, 255, 255, 0.9), inset 0px -3px 5px rgba(236, 216, 208, 0.5), 0px 8px 16px -12px rgba(92, 44, 30, 0.35)",
    primary: "inset 0px 1px 1px rgba(255, 255, 255, 0.3), 0px 12px 20px -12px rgba(48, 24, 16, 0.6)",
    pill: "rgba(84, 48, 36, 0.085)",
  },
};
type Look = typeof light;

/** The website's phone screens: warm charcoal, coral buttons, and the brand colours glowing behind the glass. */
const dark: Look = {
  colors: {
    bg: "#141111",
    card: "rgba(255, 238, 232, 0.075)",
    cardBorder: "rgba(255, 240, 234, 0.09)",
    cardAlt: "rgba(255, 238, 232, 0.075)",
    border: "rgba(255, 240, 234, 0.12)",
    surface: "#241E1D",
    surfaceBorder: "#3A302E",
    inputBorder: "rgba(255, 240, 234, 0.14)",
    secondary: "rgba(255, 238, 232, 0.11)",
    skeleton: "#262020",
    track: "#453A37",
    shade: "rgba(255, 240, 234, 0.17)",
    shadeFaint: "rgba(255, 240, 234, 0.08)",
    badge: "rgba(255, 240, 234, 0.13)",
    glass: "rgba(255, 240, 234, 0.13)",
    text: "#FBF6F4",
    muted: "#CFC4C0",
    faint: "#BAADA8",
    primary: "#FF9270",
    primarySoft: "#47291F",
    onPrimary: "#2B0D05",
    overlay: "rgba(10, 6, 5, 0.6)",
    veil: "rgba(20, 17, 17, 0.9)",
    accent: "#FF9F80",
    good: "#63D6A0",
    onGood: "#0C2A1C",
    warn: "#F3B95F",
    danger: "#FF8A98",
    protein: "#F797B4",
    carbs: "#7CCDC5",
    fat: "#EDC272",
    energy: "#FF9270",
    water: "#63BFC4",
    coach: "#E0A8D4",
    stage: "#2E2625",
    stageFloor: "#544743",
    load: "#A08F88",
  },
  pastel: { sky: "#1B3432", lilac: "#38243A", sage: "#20332A", peach: "#43281E", butter: "#3B2D17", rose: "#42232C" },
  deep: { sky: "#7CCDC5", lilac: "#E0A8D4", sage: "#8FD3A8", peach: "#FFAB8C", butter: "#EDC272", rose: "#F797B4" },
  wash: { pink: "#A23E5E", amber: "#8A5A26", coral: "#A8482E", teal: "#1F625C", mauve: "#5E3560", strength: 0.32 },
  heat: ["#6E4B2A", "#9A6136", "#CC7A4C", "#FF9270", "#FF9C9C", "#FFC2CC"],
  floating: { borderWidth: 1, borderColor: "rgba(255, 240, 234, 0.13)", boxShadow: "0px 18px 34px -12px rgba(0, 0, 0, 0.7)" },
  glass: {
    fill: "rgba(52, 42, 40, 0.5)", solid: "rgba(42, 34, 33, 0.95)", rim: "rgba(255, 240, 234, 0.16)",
    edge: "inset 0px 1px 1px rgba(255, 240, 234, 0.22), inset 0px -6px 12px rgba(255, 240, 234, 0.05)",
    card: "inset 0px 1px 0px rgba(255, 240, 234, 0.08)",
    tile: "inset 0px 1px 0px rgba(255, 240, 234, 0.13), inset 0px -20px 32px -18px rgba(255, 240, 234, 0.07)",
    button: "inset 0px 1px 1px rgba(255, 240, 234, 0.16)",
    primary: "inset 0px 1px 1px rgba(255, 255, 255, 0.45), 0px 12px 22px -12px rgba(255, 120, 84, 0.55)",
    pill: "rgba(255, 238, 232, 0.12)",
  },
};

export const colors = { ...light.colors };
export const pastel = { ...light.pastel };
export const deep = { ...light.deep };
export const wash = { ...light.wash };
export const heat = [...light.heat];
export const floating = { ...light.floating };
export const glass = { ...light.glass };
export type Pastel = keyof typeof pastel;

/** Each area of the app has its own colour, for its charts and highlights. */
const sections = () => ({ today: deep.sky, train: deep.lilac, food: deep.peach, recovery: deep.sage, progress: deep.lilac, coach: colors.coach });
export const section = sections();

let current: Scheme = "light";
export const isDark = () => current === "dark";

/** Puts a look in place. Only lib/appearance.ts calls this, as the screens must be redrawn after it. */
export function applyScheme(scheme: Scheme) {
  current = scheme;
  const look = scheme === "dark" ? dark : light;
  Object.assign(colors, look.colors);
  Object.assign(pastel, look.pastel);
  Object.assign(deep, look.deep);
  Object.assign(wash, look.wash);
  Object.assign(heat, look.heat);
  Object.assign(floating, look.floating);
  Object.assign(glass, look.glass);
  Object.assign(section, sections());
}

/** A style sheet that follows the look in use: made once for each, the first time it is needed. */
export function themed<T extends object>(make: () => T): T {
  const made: Partial<Record<Scheme, T>> = {};
  return new Proxy({} as T, { get: (_, key) => Reflect.get((made[current] ??= make()), key) });
}

/** Text and controls over the camera, photos and other dark pictures. The same in both looks. */
export const onDark = { text: "#FFFFFF", panel: "rgba(20, 20, 26, 0.72)" };

/** Which pastel an icon sits on, so the same thing looks the same on every screen. */
const ICON_PASTEL: [RegExp, Pastel][] = [
  [/^(water|heart|pulse|speedometer|map|navigate|cloud|bicycle|search|compass|eye|time|timer)/, "sky"],
  [/^(moon|leaf|body|walk|checkmark|home|library|medkit|shield|analytics)/, "sage"],
  [/^(barbell|footsteps|sparkles|mic|stats|trending|bar-chart|calendar|people|person|calculator|resize|scale)/, "lilac"],
  [/^(restaurant|flame|fitness|camera|nutrition|basket|bookmark|fast-food)/, "peach"],
  [/^(sunny|flash|trophy|star|notifications|wallet|battery)/, "butter"],
  [/^(cafe|images|chatbox|gift)/, "rose"],
];
export const pastelFor = (icon: string): Pastel => ICON_PASTEL.find(([match]) => match.test(icon))?.[1] ?? "sky";

/** The soft fill that goes with one of the theme's colours; ink goes with the brand's peach. */
export function softFor(color: string): string {
  const match = (Object.keys(deep) as Pastel[]).find((k) => deep[k] === color);
  if (match) return pastel[match];
  if (color === section.coach) return pastel.lilac;
  if (color === colors.primary || color === colors.accent) return pastel.peach;
  return color + "22";
}

/** The website's two typefaces (loaded in the root layout): a serif for titles and big numbers, a grotesk for the rest. */
export const fonts = {
  body: "HostGrotesk_400Regular",
  medium: "HostGrotesk_500Medium",
  heading: "HostGrotesk_600SemiBold",
  display: "Newsreader_400Regular",
  bold: "HostGrotesk_700Bold",
};

/** The font file for a weight. Custom fonts ignore fontWeight on Android, so each weight is its own family. */
export function fontFor(weight?: string | number) {
  const w = weight === "bold" ? 700 : Number(weight) || 400;
  return w >= 800 ? fonts.bold : w >= 600 ? fonts.heading : w >= 500 ? fonts.medium : fonts.body;
}

/** Corner sizes: cards, controls inside them, and small tags. */
export const radius = { card: 28, control: 18, tag: 12 };

export const bandColor = (band?: string) =>
  band === "high" ? colors.good : band === "low" ? colors.danger : colors.warn;

export const statusColor = (s: string) =>
  s === "ready" ? colors.good : s === "fatigued" ? colors.danger : colors.warn;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
