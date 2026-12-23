import { BlurTargetView } from "expo-blur";
import { Redirect, Tabs } from "expo-router";
import { createRef, Fragment, useState, type ComponentRef, type RefObject } from "react";
import type { View } from "react-native";
import { CoachTour } from "@/components/CoachTour";
import { FloatingTabBar } from "@/components/FloatingTabBar";
import { LogMenu } from "@/components/LogMenu";
import { Loading } from "@/components/ui";
import { useScheme } from "@/lib/appearance";
import { useAuth } from "@/lib/auth";
import { useReducedMotion } from "@/lib/motion";
import { colors } from "@/lib/theme";


export default function TabsLayout() {
  const { ready, user, startError } = useAuth();
  const reduced = useReducedMotion();
  const scheme = useScheme();
  const [adding, setAdding] = useState(false);
  // Each tab's page, for the glass bar to blur: Android can only blur a page it is pointed at.
  const [pages] = useState<Record<string, RefObject<ComponentRef<typeof View> | null>>>(() => ({ index: createRef(), train: createRef(), food: createRef(), progress: createRef() }));
  if (!ready && startError) return <Redirect href="/" />;
  // Wait for the saved login before any tab loads data.
  if (!ready) return <Loading tab />;
  if (ready && !user) return <Redirect href="/login" />;
  if (ready && user && !user.onboarded) return <Redirect href="/onboarding" />;

  return (
    <>
    <Tabs
      screenLayout={({ children, route }) => (
        <BlurTargetView ref={pages[route.name]} style={{ flex: 1 }}><Fragment key={scheme}>{children}</Fragment></BlurTargetView>
      )}
      tabBar={(props) => <FloatingTabBar {...props} blurTarget={pages[props.state.routes[props.state.index].name]} onAdd={() => setAdding(true)} />}
      screenOptions={{
        // Each tab draws its own title, so the page can scroll under the status bar.
        headerShown: false,
        sceneStyle: { backgroundColor: colors.bg },
        // The old screen slides out and the new one slides in, in the direction of the tab.
        animation: reduced ? "none" : "shift",
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Home" }} />
      <Tabs.Screen name="train" options={{ title: "Train" }} />
      <Tabs.Screen name="add" options={{ title: "" }} />
      <Tabs.Screen name="food" options={{ title: "Food" }} />
      <Tabs.Screen name="progress" options={{ title: "Progress" }} />
    </Tabs>
    <LogMenu visible={adding} onClose={() => setAdding(false)} />
    {/* First visit, or back after a long time: a guided walk through the tabs. Also starts on request from Settings. */}
    <CoachTour />
    </>
  );
}
