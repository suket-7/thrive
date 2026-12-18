import Ionicons from "@expo/vector-icons/Ionicons";
import { router, type Tabs } from "expo-router";
import { useEffect, useState, type ComponentProps } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Gradient, T, Tap } from "@/components/ui";
import { tourTarget } from "@/lib/coachTour";
import { haptic } from "@/lib/haptics";
import { useReducedMotion } from "@/lib/motion";
import { colors, floating, pastel } from "@/lib/theme";

type IconName = ComponentProps<typeof Ionicons>["name"];
type Props = Parameters<NonNullable<ComponentProps<typeof Tabs>["tabBar"]>>[0];

const ICONS: Record<string, IconName> = { index: "home", train: "barbell", food: "restaurant", progress: "stats-chart" };

/** How much of the bottom of a page the bar covers, not counting the phone's own edge. Home also has the coach bar. */
export const TAB_FLOOR = 64;
export const HOME_FLOOR = TAB_FLOOR + 64;

/**
 * Floats over the page: a white pill with the tabs (the open one is an ink circle) and a round + beside it.
 * On Home the coach's "ask anything" bar sits above.
 */
export function FloatingTabBar({ state, descriptors, emitter, navigateToTab, onAdd }: Props & { onAdd: () => void }) {
  const insets = useSafeAreaInsets();
  const home = state.routes[state.index]?.name === "index";
  return (
    <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 28, paddingBottom: Math.max(insets.bottom, 12), gap: 10 }}>
      {/* The page fades out behind the bar. */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Gradient from={colors.bg} to={colors.bg} fromOpacity={0} toOpacity={1} angle="vertical" style={{ flex: 1 }} />
      </View>
      {home ? <AskCoach /> : null}
      <View pointerEvents="box-none" style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View style={[{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 6, borderRadius: 32, backgroundColor: colors.surface }, floating]}>
          {state.routes.map((route, i) => {
            if (route.name === "add") return null;
            const title = String(descriptors[route.key].options.title ?? route.name);
            const focused = state.index === i;
            const press = () => {
              haptic.select();
              const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) navigateToTab(route.key);
            };
            return (
              <View key={route.key} ref={tourTarget(`tab-${route.name}`)} collapsable={false}>
                <Item icon={ICONS[route.name] ?? "ellipse"} title={title} focused={focused} onPress={press} />
              </View>
            );
          })}
        </View>
        <View ref={tourTarget("tab-add")} collapsable={false}>
          <Tap onPress={() => { haptic.tap(); onAdd(); }} scaleTo={0.88} accessibilityRole="button" accessibilityLabel="Log something"
            style={[{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" }, floating]}>
            <Ionicons name="add" size={30} color={colors.text} />
          </Tap>
        </View>
      </View>
    </View>
  );
}

function Item({ icon, title, focused, onPress }: { icon: IconName; title: string; focused: boolean; onPress: () => void }) {
  const reduced = useReducedMotion();
  const grow = useState(() => new Animated.Value(1))[0];
  useEffect(() => {
    if (!focused || reduced) return;
    grow.setValue(0.8);
    Animated.spring(grow, { toValue: 1, useNativeDriver: true, speed: 16, bounciness: 12 }).start();
  }, [focused, reduced, grow]);
  return (
    <Tap onPress={onPress} accessibilityRole="tab" accessibilityState={{ selected: focused }} accessibilityLabel={title}>
      <Animated.View style={{ width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", backgroundColor: focused ? colors.primary : "transparent", transform: [{ scale: grow }] }}>
        <Ionicons name={focused ? icon : (`${icon}-outline` as IconName)} size={22} color={focused ? colors.onPrimary : colors.faint} />
      </Animated.View>
    </Tap>
  );
}

/** The robot coach's face. */
export function CoachFace({ size = 34 }: { size?: number }) {
  const eye = { width: size * 0.13, height: size * 0.2, borderRadius: size * 0.07, backgroundColor: "#8FF0FF" };
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: "#AEB9F2", alignItems: "center", justifyContent: "center" }}>
      <View style={{ width: size * 0.66, height: size * 0.42, borderRadius: size * 0.2, backgroundColor: "#2A2A32", flexDirection: "row", gap: size * 0.12, alignItems: "center", justifyContent: "center" }}>
        <View style={eye} /><View style={eye} />
      </View>
    </View>
  );
}

/** Ask the coach, by typing or by voice. */
function AskCoach() {
  return (
    <View style={[{ flexDirection: "row", alignItems: "center", height: 54, paddingHorizontal: 7, borderRadius: 27, backgroundColor: colors.surface }, floating]}>
      <Tap onPress={() => { haptic.tap(); router.push("/coach"); }} scaleTo={0.98} accessibilityRole="button" accessibilityLabel="Ask the AI coach" style={{ flex: 1, height: 54, flexDirection: "row", alignItems: "center", gap: 10 }}>
        <CoachFace size={40} />
        <T color={colors.muted}>Ask your coach anything</T>
      </Tap>
      <Tap onPress={() => { haptic.tap(); router.push("/talk"); }} accessibilityRole="button" accessibilityLabel="Log your day by voice"
        style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: pastel.lilac, alignItems: "center", justifyContent: "center" }}>
        <Ionicons name="mic" size={19} color={colors.text} />
      </Tap>
    </View>
  );
}
