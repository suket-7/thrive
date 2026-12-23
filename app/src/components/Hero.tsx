import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useState, type ComponentProps, type ReactNode } from "react";
import { Animated, Easing, View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { IconBadge, T, Tap } from "@/components/ui";
import { haptic } from "@/lib/haptics";
import { useReducedMotion } from "@/lib/motion";
import { colors, deep, fonts, glass, pastel, radius, type Pastel } from "@/lib/theme";

type IconName = ComponentProps<typeof Ionicons>["name"];

/** A large pastel card with dotted rings in one corner and, optionally, a picture on the right. */
export function Hero({ tint, children, art, style }: { tint: Pastel; children: ReactNode; art?: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ borderRadius: radius.card, padding: 22, backgroundColor: pastel[tint], borderWidth: 1, borderColor: colors.cardBorder, boxShadow: glass.tile, overflow: "hidden" }, style]}>
      <Svg width={220} height={220} style={{ position: "absolute", right: -60, top: -80 }}>
        {[60, 85, 108].map((r) => <Circle key={r} cx={110} cy={110} r={r} stroke={deep[tint]} strokeOpacity={0.35} strokeWidth={1.5} strokeDasharray="1 7" strokeLinecap="round" fill="none" />)}
      </Svg>
      {art ? <View pointerEvents="none" style={{ position: "absolute", right: 0, bottom: 0, top: 0, justifyContent: "flex-end" }}>{art}</View> : null}
      {children}
    </View>
  );
}

/** A small white label for use on a Hero. */
export function Glass({ icon, text }: { icon?: IconName; text: string }) {
  return (
    <View style={{ alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 11, paddingVertical: 6, borderRadius: 16, backgroundColor: colors.glass, borderWidth: 1, borderColor: glass.rim }}>
      {icon ? <Ionicons name={icon} size={12} color={colors.text} /> : null}
      <T variant="small" color={colors.text} style={{ fontWeight: "600" }}>{text}</T>
    </View>
  );
}

/** A pastel tile: white icon circle, a number and what it is, with a drawing below that may run to the edges. */
export function Tile({ tint, icon, value, label, children, height = 172, onPress, big }: {
  tint: Pastel; icon: IconName; value: string; label: string; children?: ReactNode; height?: number; onPress: () => void; big?: boolean;
}) {
  return (
    <Tap onPress={() => { haptic.tap(); onPress(); }} scaleTo={0.97} style={{ flex: 1 }} accessibilityRole="button" accessibilityLabel={`${label}: ${value}`}>
      <View style={{ height, borderRadius: radius.card, backgroundColor: pastel[tint], borderWidth: 1, borderColor: colors.cardBorder, boxShadow: glass.tile, overflow: "hidden" }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 14, paddingBottom: 0 }}>
          <IconBadge icon={icon} color="white" size={42} />
          <View style={{ flex: 1 }}>
            <T numberOfLines={1} style={big ? { fontSize: 23, lineHeight: 29, letterSpacing: -0.5, fontFamily: fonts.heading } : { fontSize: 17, lineHeight: 22, letterSpacing: -0.3, fontFamily: fonts.heading }}>{value}</T>
            <T variant="small" numberOfLines={1} style={{ fontSize: 12, lineHeight: 17 }}>{label}</T>
          </View>
        </View>
        <View style={{ flex: 1 }}>{children}</View>
      </View>
    </Tap>
  );
}

/** Upright ticks, inked in as far as the score has got. */
export function Ticks({ pct, count = 17 }: { pct: number; count?: number }) {
  const inked = Math.round(Math.min(1, Math.max(0, pct)) * count);
  return (
    <View style={{ flex: 1, flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 18, paddingVertical: 14 }}>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={{ width: 3.5, borderRadius: 2, height: `${52 + 40 * Math.sin(i * 1.15) * Math.cos(i * 0.4)}%`, backgroundColor: i < inked ? colors.text : colors.shade }} />
      ))}
    </View>
  );
}

/** A smooth filled curve through some values, running to the edges of its tile, with a dot on the latest. */
export function Curve({ values, tint }: { values: number[]; tint: Pastel }) {
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  const max = Math.max(...values, 1);
  const inset = 16; // room on the right for the dot
  const points = values.map((v, i) => [(i / Math.max(1, values.length - 1)) * (width - inset), height - 14 - (v / max) * (height - 34)] as const);
  let line = "";
  points.forEach(([x, y], i) => {
    if (!i) { line = `M${x} ${y}`; return; }
    const [px, py] = points[i - 1];
    const mid = (px + x) / 2;
    line += `C${mid} ${py} ${mid} ${y} ${x} ${y}`;
  });
  const last = points[points.length - 1];
  return (
    <View style={{ flex: 1 }} onLayout={(e) => { const l = e.nativeEvent.layout; setSize({ width: l.width, height: l.height }); }}>
      {width && last ? (
        <Svg width={width} height={height}>
          <Path d={`${line}H${width}V${height}H0Z`} fill={deep[tint]} fillOpacity={0.22} />
          <Path d={`${line}H${width}`} stroke={deep[tint]} strokeWidth={2} fill="none" strokeLinecap="round" />
          <Circle cx={last[0]} cy={last[1]} r={5.5} fill="#FFFFFF" stroke={deep[tint]} strokeWidth={2} />
        </Svg>
      ) : null}
    </View>
  );
}

/** Rounded bars with a name under each; the last one (today) is inked. */
export function Columns({ values, labels }: { values: number[]; labels: string[] }) {
  const max = Math.max(...values, 1);
  return (
    <View style={{ flex: 1, flexDirection: "row", gap: 7, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 12 }}>
      {values.map((v, i) => {
        const today = i === values.length - 1;
        return (
          <View key={i} style={{ flex: 1, gap: 6 }}>
            <View style={{ flex: 1, justifyContent: "flex-end" }}>
              <View style={{ height: `${Math.max(10, (v / max) * 100)}%`, borderRadius: 10, backgroundColor: today && v > 0 ? colors.primary : v > 0 ? colors.shade : colors.shadeFaint }} />
            </View>
            <T variant="small" color={today ? colors.text : undefined} style={{ fontSize: 11, lineHeight: 15, textAlign: "center", ...(today ? { fontWeight: "600" as const } : {}) }}>{labels[i]}</T>
          </View>
        );
      })}
    </View>
  );
}

/** A tile with liquid that rises to the goal and gently waves. */
export function WaveTile({ icon, pct, value, label, onPress, height = 172 }: { icon: IconName; pct: number; value: string; label: string; onPress: () => void; height?: number }) {
  const reduced = useReducedMotion();
  const slide = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(Animated.timing(slide, { toValue: 1, duration: 4000, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [slide, reduced]);
  const level = 24 + Math.min(1, Math.max(0, pct)) * (height - 100);
  // Waves side by side, slid along by one wave's width, so the loop has no seam.
  const wave = "M0 12 Q40 0 80 12 T160 12 T240 12 T320 12 T400 12 T480 12 V200 H0 Z";
  return (
    <Tile tint="sky" icon={icon} value={value} label={label} onPress={onPress} height={height}>
      <Animated.View style={{ position: "absolute", left: 0, bottom: 0, height: level, width: 480, transform: [{ translateX: slide.interpolate({ inputRange: [0, 1], outputRange: [0, -160] }) }] }}>
        <Svg width={480} height={level}><Path d={wave} fill={colors.water} fillOpacity={0.3} /></Svg>
      </Animated.View>
      <View style={{ position: "absolute", right: 12, bottom: 12, width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" }}>
        <Ionicons name="add" size={20} color={colors.onPrimary} />
      </View>
    </Tile>
  );
}
