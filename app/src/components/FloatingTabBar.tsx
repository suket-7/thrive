import Ionicons from "@expo/vector-icons/Ionicons";
import { router, type Tabs } from "expo-router";
import { useEffect, useState, type ComponentProps } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { GlassSurface } from "@/components/GlassSurface";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Gradient, T, Tap } from "@/components/ui";
import { tourTarget } from "@/lib/coachTour";
import { haptic } from "@/lib/haptics";
import { useReducedMotion } from "@/lib/motion";
import { colors, glass, pastel } from "@/lib/theme";

type IconName = ComponentProps<typeof Ionicons>["name"];
type Props = Parameters<NonNullable<ComponentProps<typeof Tabs>["tabBar"]>>[0];

const ICONS: Record<string, IconName> = { index: "home", train: "barbell", food: "restaurant", progress: "stats-chart" };

/** How much of the bottom of a page the bar covers, not counting the phone's own edge. Home also has the coach bar. */
export const TAB_FLOOR = 64;
export const HOME_FLOOR = TAB_FLOOR + 64;

/**
 * Floats over the page: a pane of glass with the tabs (a lens slides to the open one) and a round + beside it.
 * On Home the coach's "ask anything" bar sits above.
 */
export function FloatingTabBar({ state, descriptors, emitter, navigateToTab, onAdd, blurTarget }: Props & {
  onAdd: () => void; /** The page to blur behind the glass (needed on Android only). */ blurTarget?: ComponentProps<typeof GlassSurface>["blurTarget"];
}) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const tabs = state.routes.filter((r) => r.name !== "add");
  const open = tabs.findIndex((r) => r.key === state.routes[state.index]?.key);
  const [width, setWidth] = useState(0);
  const step = width / tabs.length;
  const slide = useState(() => new Animated.Value(Math.max(0, open)))[0];
  useEffect(() => {
    if (open < 0) return;
    if (reduced) return slide.setValue(open);
    Animated.spring(slide, { toValue: open, useNativeDriver: true, speed: 14, bounciness: 7 }).start();
  }, [open, reduced, slide]);
  const home = state.routes[state.index]?.name === "index";
  return (
    <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 28, paddingBottom: Math.max(insets.bottom, 12), gap: 10 }}>
      {/* The page fades out behind the bar. */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Gradient from={colors.bg} to={colors.bg} fromOpacity={0} toOpacity={0.82} angle="vertical" style={{ flex: 1 }} />
      </View>
      {home ? <AskCoach blurTarget={blurTarget} /> : null}
      <View pointerEvents="box-none" style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <GlassSurface radius={32} blurTarget={blurTarget} style={{ flex: 1, height: 64, padding: 5 }}>
          <View style={{ flex: 1, flexDirection: "row" }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
          {width ? <Animated.View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: step, borderRadius: 27, backgroundColor: glass.pill, transform: [{ translateX: Animated.multiply(slide, step) }] }} /> : null}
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
              <View key={route.key} ref={tourTarget(`tab-${route.name}`)} collapsable={false} style={{ flex: 1 }}>
                <Item icon={ICONS[route.name] ?? "ellipse"} title={title} focused={focused} onPress={press} />
              </View>
            );
          })}
          </View>
        </GlassSurface>
        <View ref={tourTarget("tab-add")} collapsable={false}>
          <Tap onPress={() => { haptic.tap(); onAdd(); }} scaleTo={0.88} accessibilityRole="button" accessibilityLabel="Log something"
            style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.primary, boxShadow: glass.primary, alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="add" size={30} color={colors.onPrimary} />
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
    grow.setValue(0.88);
    Animated.spring(grow, { toValue: 1, useNativeDriver: true, speed: 16, bounciness: 12 }).start();
  }, [focused, reduced, grow]);
  return (
    <Tap onPress={onPress} accessibilityRole="tab" accessibilityState={{ selected: focused }} accessibilityLabel={title}>
      <Animated.View style={{ height: 54, gap: 2, alignItems: "center", justifyContent: "center", transform: [{ scale: grow }] }}>
        <Ionicons name={focused ? icon : (`${icon}-outline` as IconName)} size={21} color={focused ? colors.accent : colors.muted} />
        <T numberOfLines={1} color={focused ? colors.accent : colors.muted} style={{ fontSize: 11, lineHeight: 14, fontWeight: focused ? "600" : "500" }}>{title}</T>
      </Animated.View>
    </Tap>
  );
}

/** The robot coach's face. */
export function CoachFace({ size = 34 }: { size?: number }) {
  const eye = { width: size * 0.13, height: size * 0.2, borderRadius: size * 0.07, backgroundColor: "#BFF5EC" };
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: "#F3AF9B", alignItems: "center", justifyContent: "center" }}>
      <View style={{ width: size * 0.66, height: size * 0.42, borderRadius: size * 0.2, backgroundColor: "#2B1D1A", flexDirection: "row", gap: size * 0.12, alignItems: "center", justifyContent: "center" }}>
        <View style={eye} /><View style={eye} />
      </View>
    </View>
  );
}

/** Ask the coach, by typing or by voice. */
function AskCoach({ blurTarget }: { blurTarget?: ComponentProps<typeof GlassSurface>["blurTarget"] }) {
  return (
    <GlassSurface radius={27} blurTarget={blurTarget} style={{ flexDirection: "row", alignItems: "center", height: 54, paddingHorizontal: 7 }}>
      <Tap onPress={() => { haptic.tap(); router.push("/coach"); }} scaleTo={0.98} accessibilityRole="button" accessibilityLabel="Ask the AI coach" style={{ flex: 1, height: 54, flexDirection: "row", alignItems: "center", gap: 10 }}>
        <CoachFace size={40} />
        <T color={colors.muted}>Ask your coach anything</T>
      </Tap>
      <Tap onPress={() => { haptic.tap(); router.push("/talk"); }} accessibilityRole="button" accessibilityLabel="Talk with your coach"
        style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: pastel.peach, alignItems: "center", justifyContent: "center" }}>
        <Ionicons name="mic" size={19} color={colors.accent} />
      </Tap>
    </GlassSurface>
  );
}
