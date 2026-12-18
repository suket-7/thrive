import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";
import { Appearance } from "react-native";
import { applyScheme, isDark, type Scheme } from "./theme";

/** The look the user picked in Settings: light, dark, or whatever the phone is set to. Kept on this phone. */
export type LookChoice = "light" | "dark" | "system";

const KEY = "liftiq_look";
let choice: LookChoice = "light";
const listeners = new Set<() => void>();

function update() {
  // Also tells the phone, so its own dialogs and keyboard match. "unspecified" hands control back to the phone.
  Appearance.setColorScheme?.(choice === "system" ? "unspecified" : choice);
  const scheme: Scheme = choice === "system" ? (Appearance.getColorScheme() === "dark" ? "dark" : "light") : choice;
  if ((scheme === "dark") !== isDark()) applyScheme(scheme);
  listeners.forEach((l) => l());
}

Appearance.addChangeListener(() => { if (choice === "system") update(); });

/** Reads the saved choice. Wait for this before drawing anything, so the app never opens in the wrong look. */
export async function loadLook() {
  const saved = await AsyncStorage.getItem(KEY).catch(() => null);
  if (saved === "dark" || saved === "system") choice = saved;
  update();
}

export function setLook(next: LookChoice) {
  choice = next;
  update();
  void AsyncStorage.setItem(KEY, next).catch(() => {});
}

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
/** The look on screen. The navigators use it to redraw every screen when it changes. */
export const useScheme = (): Scheme => useSyncExternalStore(subscribe, () => (isDark() ? "dark" : "light"), () => "light");
export const useLookChoice = () => useSyncExternalStore(subscribe, () => choice, () => "light" as LookChoice);
