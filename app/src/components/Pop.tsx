import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useRef, useState, type ComponentProps } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import { T } from "@/components/ui";
import { useReducedMotion } from "@/lib/motion";
import { colors } from "@/lib/theme";

type IconName = ComponentProps<typeof Ionicons>["name"];

const SPARKS = Array.from({ length: 12 }, (_, i) => ({
  angle: (i / 12) * Math.PI * 2,
  reach: i % 2 ? 130 : 100,
  color: ["#FF9270", "#FFFFFF", "#F7C566", "#A4A8FF"][i % 4],
}));

/**
 * The little celebration after a choice: the icon springs up in a circle while rings and sparks burst out,
 * then it clears and `onDone` runs. With "Reduce motion" on it goes straight to `onDone`.
 */
export function Pop({ show, icon, label, onDone }: { show: boolean; icon: IconName; label?: string; onDone: () => void }) {
  const reduced = useReducedMotion();
  const anim = useState(() => new Animated.Value(0))[0];
  const done = useRef(onDone);
  useEffect(() => { done.current = onDone; });

  useEffect(() => {
    if (!show) return;
    if (reduced) { done.current(); return; }
    anim.setValue(0);
    const run = Animated.timing(anim, { toValue: 1, duration: 850, easing: Easing.linear, useNativeDriver: true });
    run.start(({ finished }) => { if (finished) done.current(); });
    return () => run.stop();
  }, [show, anim, reduced]);

  if (!show || reduced) return null;
  const between = (input: number[], output: number[]) => anim.interpolate({ inputRange: input, outputRange: output });

  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center", backgroundColor: "rgba(10,6,6,0.6)", opacity: between([0, 0.1, 0.8, 1], [0, 1, 1, 0]) }]}>
      <View style={{ width: 120, height: 120, alignItems: "center", justifyContent: "center" }}>
        {[0, 0.12].map((from) => (
          <Animated.View key={from} style={{ position: "absolute", width: 120, height: 120, borderRadius: 60, borderWidth: 3, borderColor: colors.primary,
            opacity: between([0, from + 0.05, from + 0.6, 1], [0, 0.8, 0, 0]), transform: [{ scale: between([0, from, from + 0.6, 1], [0.6, 0.6, 2.4, 2.4]) }] }} />
        ))}
        {SPARKS.map((s, i) => (
          <Animated.View key={i} style={{ position: "absolute", width: 10, height: 10, borderRadius: 5, backgroundColor: s.color,
            opacity: between([0, 0.15, 0.7, 1], [0, 1, 0, 0]),
            transform: [
              { translateX: between([0, 0.15, 0.7, 1], [0, Math.cos(s.angle) * 50, Math.cos(s.angle) * s.reach, Math.cos(s.angle) * s.reach]) },
              { translateY: between([0, 0.15, 0.7, 1], [0, Math.sin(s.angle) * 50, Math.sin(s.angle) * s.reach, Math.sin(s.angle) * s.reach]) },
            ] }} />
        ))}
        <Animated.View style={{ width: 112, height: 112, borderRadius: 56, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center",
          transform: [{ scale: between([0, 0.18, 0.28, 0.36, 1], [0.2, 1.2, 0.94, 1, 1]) }, { rotate: anim.interpolate({ inputRange: [0, 0.3, 1], outputRange: ["-25deg", "0deg", "0deg"] }) }] }}>
          <Ionicons name={icon} size={52} color={colors.onPrimary} />
        </Animated.View>
      </View>
      {label ? <Animated.View style={{ marginTop: 28, transform: [{ translateY: between([0, 0.25, 1], [16, 0, 0]) }] }}><T variant="h1">{label}</T></Animated.View> : null}
    </Animated.View>
  );
}
