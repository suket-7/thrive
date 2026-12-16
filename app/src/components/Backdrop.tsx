import { useIsFocused } from "expo-router";
import { useEffect, useState } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";
import { useReducedMotion } from "@/lib/motion";
import { colors } from "@/lib/theme";

function Light({ id, color, size }: { id: string; color: string; size: number }) {
  return (
    <Svg width={size} height={size}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={color} stopOpacity={0.26} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#${id})`} />
    </Svg>
  );
}

/**
 * The warm light behind every screen: two soft glows that drift slowly. Still when "Reduce motion" is on.
 */
export function Backdrop() {
  const reduced = useReducedMotion();
  const focused = useIsFocused();
  const drift = useState(() => new Animated.Value(0))[0];

  // Only the screen in view animates.
  useEffect(() => {
    if (reduced || !focused) return;
    const ease = { easing: Easing.inOut(Easing.sin), duration: 9000, useNativeDriver: true };
    const loop = Animated.loop(Animated.sequence([Animated.timing(drift, { toValue: 1, ...ease }), Animated.timing(drift, { toValue: 0, ...ease })]));
    loop.start();
    return () => loop.stop();
  }, [drift, reduced, focused]);

  const move = (x: number, y: number) => [
    { translateX: drift.interpolate({ inputRange: [0, 1], outputRange: [0, x] }) },
    { translateY: drift.interpolate({ inputRange: [0, 1], outputRange: [0, y] }) },
  ];

  return (
    <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, { overflow: "hidden" }]}>
      <Animated.View style={{ position: "absolute", top: -200, right: -170, transform: move(-50, 40) }}>
        <Light id="backdropTop" color={colors.primary} size={480} />
      </Animated.View>
      <Animated.View style={{ position: "absolute", bottom: -210, left: -190, transform: move(60, -50) }}>
        <Light id="backdropBottom" color="#B0405A" size={520} />
      </Animated.View>
    </View>
  );
}
