import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useState, type ComponentProps, type ReactNode } from "react";
import { Animated, Easing, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { Gradient, T, Tap } from "@/components/ui";
import { haptic } from "@/lib/haptics";
import { useReducedMotion } from "@/lib/motion";
import { colors, radius } from "@/lib/theme";

type IconName = ComponentProps<typeof Ionicons>["name"];

/** A large gradient card with dotted rings in one corner and, optionally, a picture on the right. */
export function Hero({ colours, children, art, style }: { colours: readonly [string, string]; children: ReactNode; art?: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <Gradient from={colours[0]} to={colours[1]} style={[{ borderRadius: radius.card, padding: 22 }, style]}>
      <Svg width={220} height={220} style={{ position: "absolute", right: -60, top: -80 }}>
        {[60, 85, 108].map((r) => <Circle key={r} cx={110} cy={110} r={r} stroke="#FFFFFF" strokeOpacity={0.28} strokeWidth={1.5} strokeDasharray="1 7" strokeLinecap="round" fill="none" />)}
      </Svg>
      {art ? <View pointerEvents="none" style={{ position: "absolute", right: 0, bottom: 0, top: 0, justifyContent: "flex-end" }}>{art}</View> : null}
      {children}
    </Gradient>
  );
}

/** A small frosted label for use on a Hero. */
export function Glass({ icon, text }: { icon?: IconName; text: string }) {
  return (
    <View style={{ alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 11, paddingVertical: 6, borderRadius: 14, backgroundColor: "rgba(20,10,10,0.34)" }}>
      {icon ? <Ionicons name={icon} size={12} color="#FFFFFF" /> : null}
      <T variant="small" color="#FFFFFF" style={{ fontWeight: "700" }}>{text}</T>
    </View>
  );
}

/** A row whose colour fills as far as the goal has been reached. */
export function ProgressRow({ icon, color, label, value, goal, pct, onPress }: {
  icon: IconName; color: string; label: string; value: string; goal: string; pct: number; onPress: () => void;
}) {
  const reduced = useReducedMotion();
  const shown = Math.min(1, Math.max(0, pct));
  const fill = useState(() => new Animated.Value(reduced ? shown : 0))[0];
  useEffect(() => {
    if (reduced) return fill.setValue(shown);
    Animated.timing(fill, { toValue: shown, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [fill, shown, reduced]);
  return (
    <Tap onPress={() => { haptic.tap(); onPress(); }} scaleTo={0.97} accessibilityRole="button" accessibilityLabel={`${label}: ${value} of ${goal}`}>
      <View style={{ borderRadius: 22, overflow: "hidden", backgroundColor: color + "22" }}>
        <Animated.View style={[StyleSheet.absoluteFill, { right: undefined, width: fill.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }) }]}>
          <Gradient from={color} to={color} fromOpacity={0.12} toOpacity={0.6} angle="horizontal" style={{ flex: 1 }} />
        </Animated.View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14, padding: 14 }}>
          <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: color + "33", alignItems: "center", justifyContent: "center" }}>
            <Ionicons name={icon} size={20} color={color} />
          </View>
          <View style={{ flex: 1 }}>
            <T variant="small">{label}</T>
            <T variant="h3">{value}<T variant="small"> / {goal}</T></T>
          </View>
          <T variant="small" color={colors.text}>{Math.round(pct * 100)}%</T>
        </View>
      </View>
    </Tap>
  );
}

/** A tall tile with liquid that rises to the goal and gently waves. */
export function WaveTile({ icon, color, pct, value, label, onPress }: { icon: IconName; color: string; pct: number; value: string; label: string; onPress: () => void }) {
  const reduced = useReducedMotion();
  const slide = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(Animated.timing(slide, { toValue: 1, duration: 4000, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [slide, reduced]);
  const height = 34 + Math.min(1, Math.max(0, pct)) * 100;
  // Two waves side by side, slid along by one wave's width, so the loop has no seam.
  const wave = "M0 12 Q40 0 80 12 T160 12 T240 12 T320 12 T400 12 T480 12 V200 H0 Z";
  return (
    <Tap onPress={() => { haptic.tap(); onPress(); }} scaleTo={0.96} style={{ flex: 1 }} accessibilityRole="button" accessibilityLabel={`${label}: ${value}`}>
      <View style={{ height: 176, borderRadius: radius.card, overflow: "hidden", backgroundColor: colors.card, alignItems: "center", paddingTop: 18, borderWidth: 1, borderColor: colors.border }}>
        <Animated.View style={{ position: "absolute", left: 0, bottom: 0, height, width: 480, transform: [{ translateX: slide.interpolate({ inputRange: [0, 1], outputRange: [0, -160] }) }] }}>
          <Svg width={480} height={height}><Path d={wave} fill={color} fillOpacity={0.38} /></Svg>
        </Animated.View>
        <Ionicons name={icon} size={26} color={color} />
        <T variant="h2" style={{ marginTop: 22 }}>{value}</T>
        <T variant="small" color={colors.text} style={{ position: "absolute", bottom: 14 }}>{label}</T>
      </View>
    </Tap>
  );
}
