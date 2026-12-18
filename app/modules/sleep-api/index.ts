import { requireOptionalNativeModule } from "expo-modules-core";

interface SleepApiNative {
  /** False below Android 10 or without Google Play services. */
  isAvailable(): boolean;
  /** Subscribes (safe to repeat). Needs the physical activity permission; false without it. */
  start(): Promise<boolean>;
  /** Unsubscribes and clears what was kept on the phone. */
  stop(): Promise<boolean>;
  /** The last 7 days. nights: [start, end]. readings, about every 10 minutes: [time, confidence 0-100 of being asleep]. Epoch ms. */
  read(): Promise<{ nights: [number, number][]; readings: [number, number][] }>;
}

/** Null on iPhone, on the web and in Expo Go: the module exists only in Android builds of LiftIQ. */
export default requireOptionalNativeModule<SleepApiNative>("SleepApi");
