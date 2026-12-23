import { requireOptionalNativeModule } from "expo-modules-core";

export interface NightApp { package: string; label: string; minutes: number }
export interface NightUsageResult {
  screenMinutes: number;
  /** Times the screen was on for 20 seconds or more. */
  pickups: number;
  longestDarkMinutes: number;
  /** When that longest phone-free stretch began and ended (epoch ms). Missing in builds made before this existed. */
  longestDarkStart?: number;
  longestDarkEnd?: number;
  /** Every time the screen was on: start, end, start, end... (epoch ms). Missing in older builds. */
  screenOn?: number[];
  /** Apps used for a minute or more, most first (up to 5). */
  apps: NightApp[];
  /** False on Android 8 and older, where app time stands in for screen time. */
  screenEvents: boolean;
}

interface NightUsageNative {
  hasAccess(): boolean;
  openAccessSettings(): boolean;
  nightUsage(startMs: number, endMs: number): Promise<NightUsageResult>;
}

/** Null on iPhone, on the web and in Expo Go: the module exists only in Android builds of Thrive. */
export default requireOptionalNativeModule<NightUsageNative>("NightUsage");
