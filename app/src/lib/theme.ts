/**
 * The app's two looks. `colors`, `pastel`, `deep`, `section` and `floating` always hold the look in use: lib/appearance.ts
 * swaps their contents and redraws the screens. So read them while drawing, never into a constant at the top of a
 * file; for a style sheet there, use `themed`.
 */
export type Scheme = "light" | "dark";

const light = {
  colors: {
    bg: "#F6F6F7",
    card: "#FFFFFF",
    cardBorder: "rgba(35, 35, 43, 0.04)",
    /** Fields, chips and rows inside a card. */
    cardAlt: "#F2F2F4",
    border: "rgba(35, 35, 43, 0.08)",
    /** Solid panels that sit over other content (tab bar, sheets, dialogs, input bars). */
    surface: "#FFFFFF",
    surfaceBorder: "#ECECEF",
    inputBorder: "#E4E4E9",
    /** Quieter buttons. */
    secondary: "#EAEAEE",
    skeleton: "#E9E9ED",
    /** The unfilled part of a scale, and sheet handles. */
    track: "#E1E1E6",
    /** Unfilled shapes on a pastel tile, and the faintest ones. */
    shade: "rgba(35, 35, 43, 0.12)",
    shadeFaint: "rgba(35, 35, 43, 0.06)",
    /** Icon circles and labels on a pastel tile. */
    badge: "#FFFFFF",
    glass: "rgba(255, 255, 255, 0.8)",
    text: "#23232B",
    muted: "#65656F",
    /** Hints and inactive icons. Still readable on a card. */
    faint: "#767681",
    /** Near-black ink (near-white in the dark): main buttons, the open tab and whatever is selected. Colour is left to the data. */
    primary: "#2A2A32",
    /** Tinted background behind ink highlights. */
    primarySoft: "#ECE3F6",
    /** Text on top of the ink primary color. */
    onPrimary: "#FFFFFF",
    overlay: "rgba(35, 35, 43, 0.34)",
    /** Covers the page during a celebration. */
    veil: "rgba(246, 246, 247, 0.88)",
    accent: "#7A58B0",
    /** "You're doing well": high recovery and targets met. */
    good: "#2E8B57",
    onGood: "#FFFFFF",
    warn: "#A86200",
    danger: "#CC3647",
    protein: "#B84C78",
    carbs: "#3B7C9E",
    fat: "#A8780F",
    /** Calories. */
    energy: "#E2762F",
    water: "#3B8DB5",
    coach: "#5566C4",
    /** The box the exercise robot stands in, its floor, and the weights it lifts. */
    stage: "#E4E9F2",
    stageFloor: "#C3C8D6",
    load: "#2A2A32",
  },
  /** Soft fills for tiles and icon circles. */
  pastel: { sky: "#D9EAF2", lilac: "#EBDFF6", sage: "#DDE9D3", peach: "#FBE5D6", butter: "#FAEFCB", rose: "#F8E0E5" },
  /** The strong version of each, for lines, bars and small text on top of it. */
  deep: { sky: "#3B7C9E", lilac: "#8A63BE", sage: "#5B8746", peach: "#C2622A", butter: "#A8780F", rose: "#B84C78" },
  /** The wash of colour at the top of a main tab. */
  wash: { left: "#EBDFF6", right: "#FBE5D6" },
  /** Low to high on the dotted scale. */
  heat: ["#F6D08A", "#F1B45A", "#E9963F", "#D97430", "#B9532A", "#7C3519"],
  /** The soft shadow under things that float (tab bar, toasts). */
  floating: { shadowColor: "#23232B", shadowOpacity: 0.1, shadowRadius: 20, shadowOffset: { width: 0, height: 8 }, elevation: 8, borderWidth: 1, borderColor: "rgba(35, 35, 43, 0.03)" },
};
type Look = typeof light;

/** Charcoal with a hint of violet, lit by jewel-toned tiles. Layers get lighter as they come closer, since shadows don't show. */
const dark: Look = {
  colors: {
    bg: "#0D0D11",
    card: "#18181E",
    cardBorder: "rgba(255, 255, 255, 0.06)",
    cardAlt: "#222229",
    border: "rgba(255, 255, 255, 0.09)",
    surface: "#1F1F26",
    surfaceBorder: "#2D2D36",
    inputBorder: "#30303A",
    secondary: "#2A2A33",
    skeleton: "#1E1E25",
    track: "#33333D",
    shade: "rgba(255, 255, 255, 0.15)",
    shadeFaint: "rgba(255, 255, 255, 0.07)",
    badge: "rgba(255, 255, 255, 0.11)",
    glass: "rgba(255, 255, 255, 0.11)",
    text: "#F4F3F7",
    muted: "#ABAAB8",
    faint: "#8C8B99",
    primary: "#F2F0F7",
    primarySoft: "#2E2542",
    onPrimary: "#17161D",
    overlay: "rgba(0, 0, 0, 0.6)",
    veil: "rgba(13, 13, 17, 0.88)",
    accent: "#C2A6F0",
    good: "#6FD6A0",
    onGood: "#0E2419",
    warn: "#F3B95F",
    danger: "#FF7F8B",
    protein: "#F29ABB",
    carbs: "#8ACAE8",
    fat: "#E9C56C",
    energy: "#FF9A5C",
    water: "#62B9E2",
    coach: "#A3AFFA",
    stage: "#24242E",
    stageFloor: "#454553",
    load: "#85839A",
  },
  pastel: { sky: "#172C38", lilac: "#2B2140", sage: "#1E2E1C", peach: "#3A2619", butter: "#352C15", rose: "#3A2029" },
  deep: { sky: "#8ACAE8", lilac: "#C2A6F0", sage: "#A6D48C", peach: "#F6AA7C", butter: "#E9C56C", rose: "#F29ABB" },
  wash: { left: "#3A2A63", right: "#38211A" },
  heat: ["#6B4420", "#8F5823", "#B56F2B", "#D98A3A", "#F3A957", "#FFD08F"],
  floating: { shadowColor: "#000000", shadowOpacity: 0.5, shadowRadius: 24, shadowOffset: { width: 0, height: 10 }, elevation: 12, borderWidth: 1, borderColor: "rgba(255, 255, 255, 0.08)" },
};

export const colors = { ...light.colors };
export const pastel = { ...light.pastel };
export const deep = { ...light.deep };
export const wash = { ...light.wash };
export const heat = [...light.heat];
export const floating = { ...light.floating };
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

/** The soft fill that goes with one of the theme's colours; ink goes with lilac. */
export function softFor(color: string): string {
  const match = (Object.keys(deep) as Pastel[]).find((k) => deep[k] === color);
  if (match) return pastel[match];
  if (color === colors.primary || color === colors.accent || color === section.coach) return pastel.lilac;
  return color + "22";
}

/** Typeface (loaded in the root layout). */
export const fonts = {
  body: "PlusJakartaSans_400Regular",
  medium: "PlusJakartaSans_500Medium",
  heading: "PlusJakartaSans_600SemiBold",
  display: "PlusJakartaSans_500Medium",
  bold: "PlusJakartaSans_700Bold",
};

/** The font file for a weight. Custom fonts ignore fontWeight on Android, so each weight is its own family. */
export function fontFor(weight?: string | number) {
  const w = weight === "bold" ? 700 : Number(weight) || 400;
  return w >= 800 ? fonts.bold : w >= 600 ? fonts.heading : w >= 500 ? fonts.medium : fonts.body;
}

/** Corner sizes: cards, controls inside them, and small tags. */
export const radius = { card: 26, control: 16, tag: 12 };

export const bandColor = (band?: string) =>
  band === "high" ? colors.good : band === "low" ? colors.danger : colors.warn;

export const statusColor = (s: string) =>
  s === "ready" ? colors.good : s === "fatigued" ? colors.danger : colors.warn;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
