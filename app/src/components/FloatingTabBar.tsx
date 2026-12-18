import Ionicons from "@expo/vector-icons/Ionicons";
import type { Tabs } from "expo-router";
import { useEffect, useState, type ComponentProps } from "react";
import { Animated, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { T, Tap } from "@/components/ui";
import { tourTarget } from "@/lib/coachTour";
import { haptic } from "@/lib/haptics";
import { useReducedMotion } from "@/lib/motion";
import { colors } from "@/lib/theme";

type IconName = ComponentProps<typeof Ionicons>["name"];
type Props = Parameters<NonNullable<ComponentProps<typeof Tabs>["tabBar"]>>[0];

const ICONS: Record<string, IconName> = { index: "home", train: "barbell", food: "restaurant", progress: "stats-chart" };

/** A rounded bar floating above the bottom edge. The open tab becomes a white pill with its name; + is in the middle. */
export function FloatingTabBar({ state, descriptors, emitter, navigateToTab, onAdd }: Props & { onAdd: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ backgroundColor: colors.bg, paddingHorizontal: 16, paddingTop: 8, paddingBottom: Math.max(insets.bottom, 12) }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 7, borderRadius: 36, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.surfaceBorder }}>
        {state.routes.map((route, i) => {
          if (route.name === "add") {
            return (
              <View key={route.key} ref={tourTarget("tab-add")} collapsable={false}>
                <Tap onPress={() => { haptic.tap(); onAdd(); }} scaleTo={0.88} accessibilityRole="button" accessibilityLabel="Log something"
                  style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" }}>
                  <Ionicons name="add" size={30} color={colors.onPrimary} />
                </Tap>
              </View>
            );
          }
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
      <Animated.View style={{ height: 46, minWidth: 48, paddingHorizontal: focused ? 16 : 0, borderRadius: 23, flexDirection: "row", gap: 7, alignItems: "center", justifyContent: "center", backgroundColor: focused ? "#FFFFFF" : "transparent", transform: [{ scale: grow }] }}>
        <Ionicons name={focused ? icon : (`${icon}-outline` as IconName)} size={20} color={focused ? "#1A1211" : colors.muted} />
        {focused ? <T color="#1A1211" style={{ fontWeight: "700", fontSize: 13 }}>{title}</T> : null}
      </Animated.View>
    </Tap>
  );
}
