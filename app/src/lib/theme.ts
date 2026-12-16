export const colors = {
  bg: "#0A0C10",
  /** Solid cards: flat and quiet, so the content stands out rather than the box. */
  card: "#14171E",
  /** Fields, chips and rows inside a card. */
  cardAlt: "#1E222B",
  border: "#262B36",
  /** Solid panels that sit over other content (tab bar, sheets, dialogs, input bars). */
  surface: "#101318",
  surfaceBorder: "#262B36",
  text: "#F5F7FA",
  muted: "#A8B0BD",
  /** Hints and inactive icons. Still readable on a card (above 4.5:1). */
  faint: "#848D9C",
  primary: "#4ADE80",
  primaryDark: "#166534",
  /** Tinted background behind green highlights. */
  primarySoft: "rgba(74, 222, 128, 0.14)",
  /** Text on top of the green primary color. */
  onPrimary: "#04220F",
  /** Dims the screen behind sheets and dialogs. */
  overlay: "rgba(3, 5, 8, 0.65)",
  accent: "#7DB4FF",
  warn: "#FBBF24",
  danger: "#F87171",
  protein: "#F472B6",
  carbs: "#60A5FA",
  fat: "#FBBF24",
};

/** The app uses one accent. The names stay so each screen can still say which area it belongs to. */
export const section = {
  today: colors.primary,
  train: colors.primary,
  food: colors.primary,
  recovery: colors.primary,
  progress: colors.primary,
  coach: colors.primary,
};

/** Heading typeface (loaded in the root layout). Body text uses the phone's own font. */
export const fonts = {
  heading: "PlusJakartaSans_700Bold",
  display: "PlusJakartaSans_800ExtraBold",
};

/** Corner sizes: cards, controls inside them, and small tags. */
export const radius = { card: 24, control: 16, tag: 12 };

export const bandColor = (band?: string) =>
  band === "high" ? colors.primary : band === "low" ? colors.danger : colors.warn;

export const statusColor = (s: string) =>
  s === "ready" ? colors.primary : s === "fatigued" ? colors.danger : colors.warn;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
