import Ionicons from "@expo/vector-icons/Ionicons";
import { Redirect, Tabs } from "expo-router";
import { useEffect, useState, type ComponentProps } from "react";
import { Animated } from "react-native";
import { Loading } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { haptic } from "@/lib/haptics";
import { useReducedMotion } from "@/lib/motion";
import { colors, fonts } from "@/lib/theme";

type IconName = ComponentProps<typeof Ionicons>["name"];

/** Tab icon: outline when idle; filled and coloured when selected, with a small bounce. */
const icon = (name: string) =>
  function TabIcon({ focused }: { focused: boolean }) {
    const reduced = useReducedMotion();
    const scale = useState(() => new Animated.Value(1))[0];
    useEffect(() => {
      if (!focused || reduced) return;
      scale.setValue(0.75);
      Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 14, bounciness: 14 }).start();
    }, [focused, reduced, scale]);
    return (
      <Animated.View style={{ height: 24, justifyContent: "center", transform: [{ scale }] }}>
        <Ionicons name={(focused ? name : `${name}-outline`) as IconName} color={focused ? colors.primary : colors.faint} size={21} />
      </Animated.View>
    );
  };

export default function TabsLayout() {
  const { ready, user, startError } = useAuth();
  if (!ready && startError) return <Redirect href="/" />;
  // Wait for the saved login before any tab loads data.
  if (!ready) return <Loading />;
  if (ready && !user) return <Redirect href="/login" />;
  if (ready && user && !user.onboarded) return <Redirect href="/onboarding" />;
  // First time in the app: show the tour once (it can be replayed from Progress).
  if (ready && user && user.tourSeen === false) return <Redirect href="/tour" />;

  return (
    <Tabs
      screenListeners={{ tabPress: () => haptic.select() }}
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.text,
        headerTitleStyle: { fontFamily: fonts.display, fontSize: 26 },
        headerTitleAlign: "left",
        headerShadowVisible: false,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border, borderTopWidth: 1 },
        tabBarActiveTintColor: colors.primary,
        tabBarLabelStyle: { fontSize: 11, fontWeight: "700" },
        tabBarInactiveTintColor: colors.faint,
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Today", headerShown: false, tabBarIcon: icon("today") }} />
      <Tabs.Screen name="train" options={{ title: "Train", tabBarIcon: icon("barbell") }} />
      <Tabs.Screen name="food" options={{ title: "Food", tabBarIcon: icon("restaurant") }} />
      <Tabs.Screen name="recovery" options={{ title: "Recovery", tabBarIcon: icon("battery-charging") }} />
      <Tabs.Screen name="progress" options={{ title: "Progress", tabBarIcon: icon("trending-up") }} />
    </Tabs>
  );
}
