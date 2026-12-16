import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useState } from "react";
import { Animated, Easing, View } from "react-native";
import { Tap } from "@/components/ui";
import { haptic } from "@/lib/haptics";
import { useReducedMotion } from "@/lib/motion";
import { colors } from "@/lib/theme";

const SIZE = 104;
/** The ripples reach this many times the button's width. */
const REACH = 1.7;

/** 0 → 1 over and over while `on`. */
function useLoop(on: boolean, duration: number, delay = 0) {
  const value = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    if (!on) return value.setValue(0);
    const loop = Animated.loop(Animated.timing(value, { toValue: 1, duration, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    const timer = setTimeout(() => loop.start(), delay);
    return () => { clearTimeout(timer); loop.stop(); };
  }, [on, duration, delay, value]);
  return value;
}

function Ripple({ progress, color, size }: { progress: Animated.Value; color: string; size: number }) {
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute", width: size, height: size, borderRadius: size / 2, borderWidth: size > 60 ? 3 : 2, borderColor: color,
        opacity: progress.interpolate({ inputRange: [0, 0.05, 1], outputRange: [0, 0.7, 0] }),
        transform: [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [1, REACH] }) }],
      }}
    />
  );
}

/**
 * The big mic. Idle: a slow ripple inviting a tap. Listening: quick ripples and a halo that follows the voice.
 * Busy: an arc spinning round it.
 */
export function MicOrb({ state, level = 0, label, onPress, size = SIZE }: {
  size?: number;
  state: "idle" | "listening" | "busy"; /** Loudness, 0-1. */ level?: number; label: string; onPress?: () => void;
}) {
  const reduced = useReducedMotion();
  const listening = state === "listening";
  const color = listening ? colors.danger : colors.primary;
  const idle = useLoop(!reduced && state === "idle", 2400);
  const first = useLoop(!reduced && listening, 1500);
  const second = useLoop(!reduced && listening, 1500, 500);
  const third = useLoop(!reduced && listening, 1500, 1000);
  const spin = useState(() => new Animated.Value(0))[0];
  const loudness = useState(() => new Animated.Value(0))[0];

  useEffect(() => {
    if (reduced || state !== "busy") return spin.setValue(0);
    const loop = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 900, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [state, reduced, spin]);
  useEffect(() => {
    Animated.spring(loudness, { toValue: listening ? level : 0, useNativeDriver: true, speed: 30, bounciness: 6 }).start();
  }, [level, listening, loudness]);

  // A small mic sits in a row, so it takes only its own space and lets the ripples spill over.
  const box = size < SIZE ? size : size * REACH;
  const gap = size < SIZE ? 10 : 20;

  return (
    <View style={{ width: box, height: box, alignItems: "center", justifyContent: "center" }}>
      <Ripple progress={idle} color={color} size={size} />
      <Ripple progress={first} color={color} size={size} />
      <Ripple progress={second} color={color} size={size} />
      <Ripple progress={third} color={color} size={size} />
      <Animated.View pointerEvents="none" style={{ position: "absolute", width: size, height: size, borderRadius: size / 2, backgroundColor: color, opacity: listening ? 0.3 : 0, transform: [{ scale: loudness.interpolate({ inputRange: [0, 1], outputRange: [1.05, 1.5] }) }] }} />
      {state === "busy" ? (
        <Animated.View pointerEvents="none" style={{ position: "absolute", width: size + gap, height: size + gap, borderRadius: (size + gap) / 2, borderWidth: 4, borderColor: "transparent", borderTopColor: color, transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] }) }] }} />
      ) : null}
      <Tap onPress={() => { haptic.tap(); onPress?.(); }} scaleTo={0.88} disabled={state === "busy" || !onPress}
        accessibilityRole="button" accessibilityLabel={label}
        style={{ width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center", backgroundColor: color }}>
        <Ionicons name={listening ? "stop" : "mic"} size={Math.round(size * 0.44)} color={colors.onPrimary} />
      </Tap>
    </View>
  );
}
