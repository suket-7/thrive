export const colors = {
  bg: "#141111",
  /** Warm charcoal cards, a little see-through so the glow behind them shows. */
  card: "rgba(36, 31, 31, 0.88)",
  /** Fields, chips and rows inside a card. */
  cardAlt: "#302A2A",
  border: "rgba(255, 255, 255, 0.07)",
  /** Solid panels that sit over other content (tab bar, sheets, dialogs, input bars). */
  surface: "#1F1A1A",
  surfaceBorder: "#322B2B",
  text: "#FBF6F4",
  muted: "#B9AEAB",
  /** Hints and inactive icons. Still readable on a card. */
  faint: "#948985",
  primary: "#FF9270",
  primaryDark: "#8A3522",
  /** Tinted background behind coral highlights. */
  primarySoft: "rgba(255, 146, 112, 0.16)",
  /** Text on top of the coral primary color. */
  onPrimary: "#2B0D05",
  overlay: "rgba(8, 5, 5, 0.66)",
  accent: "#A4A8FF",
  /** "You're doing well": high recovery and targets met. */
  good: "#63D6A0",
  warn: "#F7C566",
  danger: "#FF6B7A",
  protein: "#F58FBE",
  carbs: "#8FB4FF",
  fat: "#F7C566",
};

/** Colour pairs for the large gradient cards. */
export const heroes = {
  coral: ["#FFA98C", "#8E2F45"] as const,
  ember: ["#FF7A3D", "#6B1F2A"] as const,
  violet: ["#8E93F5", "#35305E"] as const,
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
export const radius = { card: 28, control: 18, tag: 12 };

export const bandColor = (band?: string) =>
  band === "high" ? colors.good : band === "low" ? colors.danger : colors.warn;

export const statusColor = (s: string) =>
  s === "ready" ? colors.good : s === "fatigued" ? colors.danger : colors.warn;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
